-- 대화 나가기 (2026-12-06)
-- Supabase → SQL Editor 에 통째로 붙여 넣고 Run 한 번 누르면 돼요. 여러 번 실행해도 괜찮아요.
--
-- 나가면: 내 대화 목록에서 사라지고, 상대 화면에는 "상대가 대화를 나갔어요"가 보이며 더 이상 메시지를 보낼 수 없어요.
-- 두 사람 모두 나가면 대화와 메시지를 완전히 지워요.
-- 찾는 분이 나간 뒤 같은 물건에 다시 "메시지"를 누르면 새 대화로 시작해요.

alter table public.conversations add column if not exists finder_left_at timestamptz;
alter table public.conversations add column if not exists asker_left_at timestamptz;

-- 대화 나가기
create or replace function public.leave_conversation(p_conv uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  c conversations;
begin
  select * into c from conversations where id = p_conv;
  if c.id is null or auth.uid() not in (c.finder, c.asker) then raise exception '대화를 찾을 수 없어요'; end if;
  update conversations set
    finder_left_at = case when auth.uid() = finder then coalesce(finder_left_at, now()) else finder_left_at end,
    asker_left_at = case when auth.uid() = asker then coalesce(asker_left_at, now()) else asker_left_at end
  where id = p_conv
  returning * into c;
  if c.finder_left_at is not null and c.asker_left_at is not null then
    delete from conversations where id = p_conv;
  end if;
end $$;
revoke all on function public.leave_conversation(uuid) from public, anon;
grant execute on function public.leave_conversation(uuid) to authenticated;

-- 대화 시작: 찾는 분이 나갔던 대화가 있으면 지우고 새로 시작해요
create or replace function public.start_conversation(p_item uuid) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  it items;
  c conversations;
  cid uuid;
begin
  if not is_member() then raise exception '한동대 이메일로 로그인해 주세요'; end if;
  select * into it from items where id = p_item;
  if it.id is null then raise exception '삭제되었거나 없는 물건이에요'; end if;
  if it.owner = auth.uid() then raise exception '내가 올린 물건이에요'; end if;

  select * into c from conversations where item_id = p_item and asker = auth.uid();
  if c.id is not null and c.asker_left_at is null then return c.id; end if;
  if it.status <> 'open' then raise exception '이미 정리된 물건이에요'; end if;
  if c.id is not null then delete from conversations where id = c.id; end if;

  insert into conversations (item_id, finder, asker) values (p_item, it.owner, auth.uid()) returning id into cid;
  return cid;
end $$;

-- 메시지 보내기: 누군가 나간 대화에는 보낼 수 없어요 (나머지는 그대로)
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
  if c.finder_left_at is not null or c.asker_left_at is not null then raise exception '나간 대화라 메시지를 보낼 수 없어요'; end if;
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
