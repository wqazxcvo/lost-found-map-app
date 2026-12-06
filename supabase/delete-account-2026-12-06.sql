-- 회원 탈퇴 (2026-12-06)
-- Supabase → SQL Editor 에 통째로 붙여 넣고 Run 한 번 누르면 돼요. 여러 번 실행해도 괜찮아요.
--
-- 탈퇴하면 auth.users 에서 그 사람이 지워지고,
-- 모든 표가 "on delete cascade" 로 연결돼 있어서 올린 글 · 찾는 물건 · 확인 요청 · 알림 · 대화가 같이 지워져요.
-- 사진 파일은 SQL 로 지울 수 없어서(Supabase 규칙) 앱이 먼저 지우고 나서 delete_account() 를 불러요.

-- 1) 앱이 지울 내 사진 목록
create or replace function public.my_photo_paths()
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'items', coalesce((select jsonb_agg(photo_path) from items where owner = auth.uid() and photo_path is not null), '[]'::jsonb),
    'claims', coalesce((select jsonb_agg(photo_path) from claims where claimant = auth.uid() and photo_path is not null), '[]'::jsonb),
    'messages', coalesce((select jsonb_agg(photo_path) from messages where sender = auth.uid() and photo_path is not null), '[]'::jsonb)
  );
$$;

-- 2) 내 계정 지우기
create or replace function public.delete_account()
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception '로그인이 필요해요'; end if;
  delete from auth.users where id = auth.uid();
end $$;

revoke all on function public.my_photo_paths() from public, anon;
revoke all on function public.delete_account() from public, anon;
grant execute on function public.my_photo_paths() to authenticated;
grant execute on function public.delete_account() to authenticated;

-- 3) 내 폴더의 사진은 내가 지울 수 있게 (items 는 이미 있어요)
drop policy if exists "claims 사진 지우기" on storage.objects;
create policy "claims 사진 지우기" on storage.objects for delete to authenticated
  using (bucket_id = 'claims' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "messages 사진 지우기" on storage.objects;
create policy "messages 사진 지우기" on storage.objects for delete to authenticated
  using (bucket_id = 'messages' and (storage.foldername(name))[1] = auth.uid()::text);
