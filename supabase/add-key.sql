-- 품목 "열쇠" 추가 (2026-12-04). Supabase SQL Editor에 붙여넣고 Run 하면 돼요.
-- 알림 문구에 "물건" 대신 "열쇠"라고 나오게 해 줘요.
create or replace function public.cat_label(c text) returns text language sql immutable as $$
  select case c
    when 'wallet' then '지갑' when 'earphone' then '이어폰' when 'device' then '휴대폰·전자기기' when 'key' then '열쇠'
    when 'studentid' then '학생증' when 'card' then '카드' when 'idcard' then '신분증'
    when 'bag' then '가방' when 'tumbler' then '텀블러' else '물건' end
$$;
