-- 분실물 지도 · Supabase 설정
-- Supabase 대시보드 > SQL Editor > New query 에 이 파일 내용을 통째로 붙여 넣고 Run 을 누르세요.
-- 여러 번 실행해도 괜찮도록 만들었어요.

create extension if not exists pg_net with schema extensions;

-- ───────── 한동대 이메일로 로그인했는지 ─────────
create or replace function public.is_member() returns boolean
language sql stable as $$
  select coalesce(auth.jwt() ->> 'email', '') ilike '%@handong.ac.kr'
$$;

-- ───────── 표 만들기 ─────────

-- 주운 물건
create table if not exists public.items (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null default auth.uid() references auth.users on delete cascade,
  category text not null,
  cat_etc text,                       -- 품목 '기타'일 때 직접 적은 이름
  color text not null,
  color_etc text,                     -- 색상 '기타'일 때 직접 적은 색
  keeping text not null default 'box' check (keeping in ('box', 'self')), -- box: 보관함, self: 직접 보관 중
  box_id text,
  handover text,                      -- 직접 보관 중일 때 전달 방법
  memo text,
  photo_path text,                    -- 저장소 items 안의 사진 위치
  found_on date not null default current_date,
  found_lat double precision,
  found_lng double precision,
  found_label text,
  status text not null default 'open' check (status in ('open', 'done')),
  pending_claim_at timestamptz,
  report_count int not null default 0,
  created_at timestamptz not null default now()
);

-- 잃어버린 물건 (알림 받기)
create table if not exists public.lost (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null default auth.uid() references auth.users on delete cascade,
  category text not null,
  color text not null,
  any_color boolean not null default false, -- 색이 달라도 알림
  cat_etc text,
  color_etc text,
  place text,
  lost_lat double precision,          -- 잃어버린 곳 (지도 핀)
  lost_lng double precision,
  lost_on date,
  memo text,
  status text not null default 'open' check (status in ('open', 'closed')),
  created_at timestamptz not null default now()
);

-- 찾아갔어요 (수령 확인 요청)
create table if not exists public.claims (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null references public.items on delete cascade,
  claimant uuid not null default auth.uid() references auth.users on delete cascade,
  photo_path text,                    -- 저장소 claims 안의 사진 위치
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  created_at timestamptz not null default now(),
  decided_at timestamptz
);

-- 앱 안 알림 목록
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  to_uid uuid not null references auth.users on delete cascade,
  kind text not null,                 -- match, claim, approved, rejected
  item_id uuid references public.items on delete cascade,
  claim_id uuid references public.claims on delete cascade,
  title text not null,
  body text not null,
  read boolean not null default false,
  created_at timestamptz not null default now()
);

-- 폰 알림 주소 (Expo push token)
create table if not exists public.devices (
  token text primary key,
  uid uuid not null references auth.users on delete cascade,
  updated_at timestamptz not null default now()
);

-- 신고
create table if not exists public.reports (
  item_id uuid not null references public.items on delete cascade,
  reporter uuid not null default auth.uid() references auth.users on delete cascade,
  reason text not null,
  created_at timestamptz not null default now(),
  primary key (item_id, reporter)
);

create index if not exists items_open_idx on public.items (status, created_at desc);
create index if not exists lost_match_idx on public.lost (status, category);
create index if not exists notifications_to_idx on public.notifications (to_uid, created_at desc);

-- ───────── 누가 무엇을 할 수 있는지 (RLS) ─────────

alter table public.items enable row level security;
alter table public.lost enable row level security;
alter table public.claims enable row level security;
alter table public.notifications enable row level security;
alter table public.devices enable row level security;
alter table public.reports enable row level security;

drop policy if exists "items: 누구나 보기" on public.items;
create policy "items: 누구나 보기" on public.items for select
  using (report_count < 3 or owner = auth.uid());
drop policy if exists "items: 학생만 등록" on public.items;
create policy "items: 학생만 등록" on public.items for insert to authenticated
  with check (owner = auth.uid() and public.is_member());
drop policy if exists "items: 올린 사람만 수정" on public.items;
create policy "items: 올린 사람만 수정" on public.items for update to authenticated
  using (owner = auth.uid()) with check (owner = auth.uid());
drop policy if exists "items: 올린 사람만 삭제" on public.items;
create policy "items: 올린 사람만 삭제" on public.items for delete to authenticated
  using (owner = auth.uid());
-- 올린 사람도 신고 수·수령 확인 시각은 직접 못 바꿔요
revoke update on public.items from anon, authenticated;
grant update (status, memo, handover) on public.items to authenticated;

drop policy if exists "lost: 본인만" on public.lost;
create policy "lost: 본인만" on public.lost for all to authenticated
  using (owner = auth.uid()) with check (owner = auth.uid() and public.is_member());

drop policy if exists "claims: 요청한 사람과 올린 사람만 보기" on public.claims;
create policy "claims: 요청한 사람과 올린 사람만 보기" on public.claims for select to authenticated
  using (claimant = auth.uid() or exists (select 1 from public.items i where i.id = item_id and i.owner = auth.uid()));
-- 요청 만들기·결정은 아래 함수(create_claim, decide_claim)로만 해요.

drop policy if exists "notifications: 받는 사람만" on public.notifications;
create policy "notifications: 받는 사람만" on public.notifications for select to authenticated
  using (to_uid = auth.uid());
drop policy if exists "notifications: 읽음 표시" on public.notifications;
create policy "notifications: 읽음 표시" on public.notifications for update to authenticated
  using (to_uid = auth.uid()) with check (to_uid = auth.uid());
drop policy if exists "notifications: 지우기" on public.notifications;
create policy "notifications: 지우기" on public.notifications for delete to authenticated
  using (to_uid = auth.uid());
revoke update on public.notifications from anon, authenticated;
grant update (read) on public.notifications to authenticated;

drop policy if exists "devices: 본인만" on public.devices;
create policy "devices: 본인만" on public.devices for select to authenticated using (uid = auth.uid());
-- devices·reports 쓰기는 함수로만 해요.

-- ───────── 글자 바꾸기 (알림 문구용) ─────────

create or replace function public.cat_label(c text) returns text language sql immutable as $$
  select case c
    when 'wallet' then '지갑' when 'earphone' then '이어폰' when 'device' then '휴대폰·전자기기' when 'key' then '열쇠'
    when 'studentid' then '학생증' when 'card' then '카드' when 'idcard' then '신분증'
    when 'bag' then '가방' when 'tumbler' then '텀블러' else '물건' end
$$;

create or replace function public.color_label(c text) returns text language sql immutable as $$
  select case c
    when 'black' then '검정' when 'white' then '흰색' when 'gray' then '회색'
    when 'brown' then '갈색' when 'navy' then '남색' else '' end
$$;

create or replace function public.place_label(i public.items) returns text language sql immutable as $$
  select case
    when i.keeping = 'self' then '주운 분이 직접 보관 중'
    else case i.box_id
      when 'hakgwan' then '학생회관' when 'library' then '오석관' when 'hyundong' then '현동홀'
      when 'newton' then '뉴턴홀' when 'nehemiah' then '느헤미야홀' else '' end || ' 보관함'
  end
$$;

-- ───────── 알림 보내기 (앱 안 알림 + 폰 푸시) ─────────

create or replace function public.send_notice(p_uid uuid, p_kind text, p_item uuid, p_claim uuid, p_title text, p_body text)
returns void language plpgsql security definer set search_path = public as $$
declare
  msgs jsonb;
begin
  insert into notifications (to_uid, kind, item_id, claim_id, title, body)
  values (p_uid, p_kind, p_item, p_claim, p_title, p_body);

  select jsonb_agg(jsonb_build_object(
    'to', d.token, 'title', p_title, 'body', p_body, 'sound', 'default',
    'channelId', 'default', 'priority', 'high',
    'data', jsonb_build_object('kind', p_kind, 'item', p_item, 'claim', p_claim)))
  into msgs from devices d where d.uid = p_uid;

  if msgs is not null then
    perform net.http_post(
      url := 'https://exp.host/--/api/v2/push/send',
      body := msgs,
      headers := '{"Content-Type": "application/json", "Accept": "application/json"}'::jsonb);
  end if;
end $$;
revoke execute on function public.send_notice(uuid, text, uuid, uuid, text, text) from public, anon, authenticated;

-- 물건이 올라오면: 같은 품목·색상(또는 색 무관)으로 알림 받는 사람에게 알리기
create or replace function public.on_item_insert() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  r record;
begin
  for r in
    select distinct l.owner from lost l
    where l.status = 'open' and l.category = new.category
      and (l.any_color or l.color = new.color) and l.owner <> new.owner
  loop
    perform send_notice(r.owner, 'match', new.id, null, '비슷한 물건이 들어왔어요',
      trim(coalesce(nullif(new.color_etc, ''), color_label(new.color)) || ' ' ||
           coalesce(nullif(new.cat_etc, ''), cat_label(new.category))) || ' · ' || place_label(new));
  end loop;
  return new;
end $$;

drop trigger if exists items_notify on public.items;
create trigger items_notify after insert on public.items
  for each row execute function public.on_item_insert();

-- ───────── 앱에서 부르는 함수 ─────────

-- 찾아갔어요: 사진을 올린 뒤 요청 만들기
create or replace function public.create_claim(p_item uuid, p_photo text) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  it items;
  cid uuid;
begin
  if not is_member() then raise exception '한동대 이메일로 로그인해 주세요'; end if;
  select * into it from items where id = p_item;
  if it.id is null or it.status <> 'open' then raise exception '이미 정리된 물건이에요'; end if;
  if it.owner = auth.uid() then raise exception '내가 올린 물건이에요'; end if;
  if p_photo is null or split_part(p_photo, '/', 1) <> auth.uid()::text then raise exception '사진이 필요해요'; end if;
  if exists (select 1 from claims where item_id = p_item and claimant = auth.uid() and status = 'pending') then
    raise exception '이미 확인 요청을 보냈어요';
  end if;

  insert into claims (item_id, claimant, photo_path) values (p_item, auth.uid(), p_photo) returning id into cid;
  update items set pending_claim_at = now() where id = p_item;
  perform send_notice(it.owner, 'claim', p_item, cid, '수령 확인 요청',
    cat_label(it.category) || '을(를) 찾아갔다는 사진이 왔어요. 맞는지 확인해 주세요.');
  return cid;
end $$;

-- 맞아요 / 아니에요
create or replace function public.decide_claim(p_claim uuid, p_approve boolean) returns void
language plpgsql security definer set search_path = public as $$
declare
  c claims;
  it items;
begin
  select * into c from claims where id = p_claim;
  select * into it from items where id = c.item_id;
  if it.owner is distinct from auth.uid() then raise exception '내가 올린 물건만 확인할 수 있어요'; end if;
  if c.status <> 'pending' then return; end if;

  if p_approve then
    update claims set status = 'approved', decided_at = now() where id = p_claim;
    update claims set status = 'rejected', decided_at = now() where item_id = it.id and status = 'pending';
    update items set status = 'done' where id = it.id;
    -- 찾은 사람이 같은 물건으로 받던 알림은 끄기
    update lost set status = 'closed'
      where owner = c.claimant and status = 'open' and category = it.category and (any_color or color = it.color);
    perform send_notice(c.claimant, 'approved', it.id, p_claim, '수령 완료',
      cat_label(it.category) || ' 수령이 확인됐어요. 찾으셔서 다행이에요!');
  else
    update claims set status = 'rejected', decided_at = now() where id = p_claim;
    update items set pending_claim_at = null where id = it.id
      and not exists (select 1 from claims where item_id = it.id and status = 'pending');
    perform send_notice(c.claimant, 'rejected', it.id, p_claim, '확인 요청이 거절됐어요',
      '올린 분이 다른 물건이라고 했어요. 물건을 다시 확인해 주세요.');
  end if;
end $$;

-- 신고하기 (3번 신고되면 목록에서 숨겨져요)
create or replace function public.report_item(p_item uuid, p_reason text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_member() then raise exception '한동대 이메일로 로그인해 주세요'; end if;
  insert into reports (item_id, reporter, reason) values (p_item, auth.uid(), left(p_reason, 200))
  on conflict do nothing;
  if found then
    update items set report_count = report_count + 1 where id = p_item;
  end if;
end $$;

-- 폰 알림 주소 저장
create or replace function public.save_push_token(p_token text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then return; end if;
  insert into devices (token, uid, updated_at) values (p_token, auth.uid(), now())
  on conflict (token) do update set uid = excluded.uid, updated_at = now();
end $$;

-- 로그아웃할 때 이 폰으로 알림이 안 오게
create or replace function public.forget_push_token(p_token text) returns void
language plpgsql security definer set search_path = public as $$
begin
  delete from devices where token = p_token and uid = auth.uid();
end $$;

revoke execute on function public.create_claim(uuid, text), public.decide_claim(uuid, boolean),
  public.report_item(uuid, text), public.save_push_token(text), public.forget_push_token(text) from public, anon;
grant execute on function public.create_claim(uuid, text), public.decide_claim(uuid, boolean),
  public.report_item(uuid, text), public.save_push_token(text), public.forget_push_token(text) to authenticated;

-- ───────── 실시간 반영 (새 물건·알림이 바로 화면에 뜨게) ─────────
do $$
begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'items') then
    alter publication supabase_realtime add table public.items;
  end if;
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'notifications') then
    alter publication supabase_realtime add table public.notifications;
  end if;
end $$;

-- ───────── 사진 저장소 ─────────
-- items: 물건 사진 (누구나 볼 수 있음) · claims: 찾아간 사람 사진 (요청한 사람과 올린 사람만)

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('items', 'items', true, 3145728, array['image/jpeg']),
       ('claims', 'claims', false, 3145728, array['image/jpeg'])
on conflict (id) do nothing;

drop policy if exists "items 사진 올리기" on storage.objects;
create policy "items 사진 올리기" on storage.objects for insert to authenticated
  with check (bucket_id = 'items' and (storage.foldername(name))[1] = auth.uid()::text and public.is_member());
drop policy if exists "items 사진 지우기" on storage.objects;
create policy "items 사진 지우기" on storage.objects for delete to authenticated
  using (bucket_id = 'items' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "claims 사진 올리기" on storage.objects;
create policy "claims 사진 올리기" on storage.objects for insert to authenticated
  with check (bucket_id = 'claims' and (storage.foldername(name))[1] = auth.uid()::text and public.is_member());
drop policy if exists "claims 사진 보기" on storage.objects;
create policy "claims 사진 보기" on storage.objects for select to authenticated
  using (bucket_id = 'claims' and (
    (storage.foldername(name))[1] = auth.uid()::text
    or exists (select 1 from public.claims c join public.items i on i.id = c.item_id
               where c.photo_path = storage.objects.name and i.owner = auth.uid())));


grant usage on schema public to anon, authenticated;

grant select on public.items to anon, authenticated;
grant insert, delete on public.items to authenticated;
grant update (status, memo, handover) on public.items to authenticated;

grant select, insert, update, delete on public.lost to authenticated;
grant select on public.claims to authenticated;
grant select, delete on public.notifications to authenticated;
grant update (read) on public.notifications to authenticated;
grant select on public.devices to authenticated;

grant execute on function public.is_member() to anon, authenticated;
grant execute on function public.cat_label(text), public.color_label(text), public.place_label(public.items) to anon, authenticated;
grant execute on function public.create_claim(uuid, text), public.decide_claim(uuid, boolean),
  public.report_item(uuid, text), public.save_push_token(text), public.forget_push_token(text) to authenticated;
