-- 2026-12-05 업데이트: "기타" 직접 입력 + 잃어버린 곳 지도 핀
-- Supabase → SQL Editor → New query 에 통째로 붙여 넣고 Run 한 번만 누르면 돼요.
-- 여러 번 실행해도 괜찮아요 (이미 있으면 건너뛰어요). 기존 데이터는 지우지 않아요.

-- 1) 새 칸 만들기
alter table public.items add column if not exists cat_etc text;   -- 품목 '기타'일 때 직접 적은 이름 (예: 우산)
alter table public.items add column if not exists color_etc text; -- 색상 '기타'일 때 직접 적은 색 (예: 하늘색)
alter table public.lost  add column if not exists cat_etc text;
alter table public.lost  add column if not exists color_etc text;
alter table public.lost  add column if not exists lost_lat double precision; -- 잃어버린 곳 (지도 핀)
alter table public.lost  add column if not exists lost_lng double precision;

-- 2) 알림 문구에 직접 적은 이름이 나오게 (예: "하늘색 우산 · 학생회관 보관함")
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

-- 3) 앱이 새 칸을 바로 알아보게 해요
notify pgrst, 'reload schema';
