-- 2026-12-06 업데이트: 개인 메시지 (물건 글에 붙은 1:1 대화)
-- Supabase → SQL Editor → New query 에 통째로 붙여 넣고 Run 한 번만 누르면 돼요.
-- 여러 번 실행해도 괜찮아요. 기존 데이터는 지우지 않아요.
--
-- 규칙
-- · 대화는 물건 글 하나에, 글을 올린 사람(주운 분)과 말을 건 사람(찾는 분) 둘만 있어요.
-- · 서로에게는 "주운 분" / "찾는 분"으로만 보여요. 이메일·학번은 보이지 않아요.
-- · 물건이 찾아감(수령 완료)이 되면 기록은 남고 새 메시지는 못 보내요.
-- · 한쪽이 차단하면 더 이상 메시지를 보낼 수 없어요.

-- ───────── 표 만들기 ─────────

create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null references public.items on delete cascade,
  finder uuid not null references auth.users on delete cascade,   -- 글을 올린 사람 (주운 분)
  asker uuid not null references auth.users on delete cascade,    -- 말을 건 사람 (찾는 분)
  last_text text,                                                  -- 목록에 보여 줄 마지막 메시지
  last_sender uuid,
  last_at timestamptz not null default now(),
  finder_read_at timestamptz not null default now(),               -- 각자 마지막으로 읽은 때
  asker_read_at timestamptz not null default now(),
  blocked_by uuid,                                                 -- 차단한 사람 (없으면 null)
  created_at timestamptz not null default now(),
  unique (item_id, asker)
);

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  conv_id uuid not null references public.conversations on delete cascade,
  sender uuid not null references auth.users on delete cascade,
  body text check (char_length(body) <= 1000),
  photo_path text,                                                 -- 저장소 messages 안의 사진 위치
  created_at timestamptz not null default now()
);

create table if not exists public.conversation_reports (
  conv_id uuid not null references public.conversations on delete cascade,
  reporter uuid not null references auth.users on delete cascade,
  reason text not null,
  created_at timestamptz not null default now(),
  primary key (conv_id, reporter)
);

create index if not exists conversations_finder_idx on public.conversations (finder, last_at desc);
create index if not exists conversations_asker_idx on public.conversations (asker, last_at desc);
create index if not exists messages_conv_idx on public.messages (conv_id, created_at);

-- ───────── 누가 볼 수 있는지 (RLS) ─────────
-- 대화하는 두 사람만 볼 수 있어요. 쓰기는 아래 함수로만 해요.

alter table public.conversations enable row level security;
alter table public.messages enable row level security;
alter table public.conversation_reports enable row level security;

drop policy if exists "conversations: 두 사람만 보기" on public.conversations;
create policy "conversations: 두 사람만 보기" on public.conversations for select to authenticated
  using (auth.uid() in (finder, asker));

drop policy if exists "messages: 두 사람만 보기" on public.messages;
create policy "messages: 두 사람만 보기" on public.messages for select to authenticated
  using (exists (select 1 from public.conversations c where c.id = conv_id and auth.uid() in (c.finder, c.asker)));

-- ───────── 폰 푸시만 보내기 (메시지는 앱 안 알림 목록에 쌓지 않아요) ─────────

create or replace function public.push_only(p_uid uuid, p_title text, p_body text, p_data jsonb)
returns void language plpgsql security definer set search_path = public as $$
declare
  msgs jsonb;
begin
  select jsonb_agg(jsonb_build_object(
    'to', d.token, 'title', p_title, 'body', p_body, 'sound', 'default',
    'channelId', 'default', 'priority', 'high', 'data', p_data))
  into msgs from devices d where d.uid = p_uid;

  if msgs is not null then
    perform net.http_post(
      url := 'https://exp.host/--/api/v2/push/send',
      body := msgs,
      headers := '{"Content-Type": "application/json", "Accept": "application/json"}'::jsonb);
  end if;
end $$;
revoke execute on function public.push_only(uuid, text, text, jsonb) from public, anon, authenticated;

-- ───────── 앱에서 부르는 함수 ─────────

-- 대화 시작 (이미 있으면 그 대화를 돌려줘요)
create or replace function public.start_conversation(p_item uuid) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  it items;
  cid uuid;
begin
  if not is_member() then raise exception '한동대 이메일로 로그인해 주세요'; end if;
  select * into it from items where id = p_item;
  if it.id is null then raise exception '삭제되었거나 없는 물건이에요'; end if;
  if it.owner = auth.uid() then raise exception '내가 올린 물건이에요'; end if;

  select id into cid from conversations where item_id = p_item and asker = auth.uid();
  if cid is not null then return cid; end if;
  if it.status <> 'open' then raise exception '이미 정리된 물건이에요'; end if;

  insert into conversations (item_id, finder, asker) values (p_item, it.owner, auth.uid()) returning id into cid;
  return cid;
end $$;

-- 메시지 보내기 (글자, 사진, 또는 둘 다)
create or replace function public.send_message(p_conv uuid, p_body text, p_photo text) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  c conversations;
  it items;
  mid uuid;
  other uuid;
  txt text := nullif(trim(coalesce(p_body, '')), '');
  preview text;
begin
  select * into c from conversations where id = p_conv;
  if c.id is null or auth.uid() not in (c.finder, c.asker) then raise exception '대화를 찾을 수 없어요'; end if;
  if c.blocked_by is not null then raise exception '차단된 대화라 메시지를 보낼 수 없어요'; end if;
  select * into it from items where id = c.item_id;
  if it.status <> 'open' or (it.pending_claim_at is not null and it.pending_claim_at < now() - interval '7 days') then
    raise exception '물건을 찾아가서 대화가 끝났어요';
  end if;
  if txt is null and p_photo is null then raise exception '보낼 내용을 적어 주세요'; end if;
  if p_photo is not null and split_part(p_photo, '/', 1) <> auth.uid()::text then raise exception '사진을 다시 올려 주세요'; end if;

  insert into messages (conv_id, sender, body, photo_path) values (p_conv, auth.uid(), txt, p_photo) returning id into mid;

  preview := coalesce(left(txt, 80), '사진을 보냈어요');
  update conversations set last_text = preview, last_sender = auth.uid(), last_at = now(),
    finder_read_at = case when auth.uid() = finder then now() else finder_read_at end,
    asker_read_at = case when auth.uid() = asker then now() else asker_read_at end
  where id = p_conv;

  other := case when auth.uid() = c.finder then c.asker else c.finder end;
  perform push_only(other,
    case when auth.uid() = c.finder then '주운 분' else '찾는 분' end || ' · ' || coalesce(nullif(it.cat_etc, ''), cat_label(it.category)),
    preview,
    jsonb_build_object('kind', 'message', 'conv', p_conv, 'item', c.item_id));
  return mid;
end $$;

-- 읽음 표시
create or replace function public.read_conversation(p_conv uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  update conversations set
    finder_read_at = case when auth.uid() = finder then now() else finder_read_at end,
    asker_read_at = case when auth.uid() = asker then now() else asker_read_at end
  where id = p_conv and auth.uid() in (finder, asker);
end $$;

-- 차단 (reason이 있으면 신고도 같이 남겨요)
create or replace function public.block_conversation(p_conv uuid, p_reason text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from conversations where id = p_conv and auth.uid() in (finder, asker)) then
    raise exception '대화를 찾을 수 없어요';
  end if;
  update conversations set blocked_by = coalesce(blocked_by, auth.uid()) where id = p_conv;
  if nullif(trim(coalesce(p_reason, '')), '') is not null then
    insert into conversation_reports (conv_id, reporter, reason) values (p_conv, auth.uid(), left(p_reason, 200))
    on conflict do nothing;
  end if;
end $$;

revoke execute on function public.start_conversation(uuid), public.send_message(uuid, text, text),
  public.read_conversation(uuid), public.block_conversation(uuid, text) from public, anon;
grant execute on function public.start_conversation(uuid), public.send_message(uuid, text, text),
  public.read_conversation(uuid), public.block_conversation(uuid, text) to authenticated;

grant select on public.conversations, public.messages to authenticated;

-- ───────── 실시간 반영 (새 메시지가 바로 화면에 뜨게) ─────────
do $$
begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'conversations') then
    alter publication supabase_realtime add table public.conversations;
  end if;
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'messages') then
    alter publication supabase_realtime add table public.messages;
  end if;
end $$;

-- ───────── 사진 저장소: messages (대화하는 두 사람만 볼 수 있음) ─────────

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('messages', 'messages', false, 3145728, array['image/jpeg'])
on conflict (id) do nothing;

drop policy if exists "messages 사진 올리기" on storage.objects;
create policy "messages 사진 올리기" on storage.objects for insert to authenticated
  with check (bucket_id = 'messages' and (storage.foldername(name))[1] = auth.uid()::text and public.is_member());
drop policy if exists "messages 사진 보기" on storage.objects;
create policy "messages 사진 보기" on storage.objects for select to authenticated
  using (bucket_id = 'messages' and (
    (storage.foldername(name))[1] = auth.uid()::text
    or exists (select 1 from public.messages m join public.conversations c on c.id = m.conv_id
               where m.photo_path = storage.objects.name and auth.uid() in (c.finder, c.asker))));
