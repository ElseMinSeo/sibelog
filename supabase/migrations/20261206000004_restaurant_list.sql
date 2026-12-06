-- 검색·홈 목록용 뷰: 가게 + 점수 + 분류 이름. 합쳐졌거나 숨긴 가게는 뺀다.
-- security_invoker: 부르는 사람의 권한과 RLS로 읽는다 (뷰가 RLS를 건너뛰지 않게).
create view public.restaurant_list
with (security_invoker = true)
as
select
  r.id,
  r.slug,
  r.name,
  r.address,
  r.district,
  r.region,
  r.price_band,
  r.category_id,
  c.name as category_name,
  coalesce(s.review_count, 0) as review_count,
  s.bayesian_score,
  r.created_at
from public.restaurants r
join public.categories c on c.id = r.category_id
left join public.restaurant_scores s on s.restaurant_id = r.id
where r.merged_into is null and not r.is_hidden;

-- 뷰는 읽기만. Supabase 기본 권한이 새 객체에 쓰기 권한을 주므로 거둔다.
revoke all on public.restaurant_list from anon, authenticated;
grant select on public.restaurant_list to anon, authenticated;

-- 앞으로 만드는 테이블·뷰도 anon/authenticated에 쓰기 권한이 자동으로 붙지 않게
alter default privileges in schema public revoke insert, update, delete, truncate on tables from anon, authenticated;
alter default privileges in schema public revoke execute on functions from public, anon, authenticated;
