-- 앱이 표를 읽고 쓸 수 있게 허락하기 (새 Supabase 프로젝트는 기본으로 막혀 있어요)
-- 실제로 "누가 어떤 줄을" 볼 수 있는지는 setup.sql 의 규칙(RLS)이 따로 지켜요.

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
