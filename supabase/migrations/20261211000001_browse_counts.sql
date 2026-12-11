-- 홈 "동네로 찾기"·"종류로 찾기" 옆에 붙는 가게 수 (영업 중인 가게만, 숨김·합쳐진 가게 빼고).
-- kind = 'region': 동네(동)별. 같은 이름의 동이 다른 구에 있을 수 있어 district로 나눈다.
-- kind = 'category': 맨 위 분류별. 하위 분류의 가게도 더한다. 가게가 없는 분류도 0으로 나온다.
-- security_invoker: 부르는 사람의 권한과 RLS로 센다 (restaurant_list와 같다).
create view public.browse_counts
with (security_invoker = true)
as
select 'region'::text as kind, r.district, r.region as name, 0 as sort_order, count(*)::int as restaurant_count
from public.restaurants r
where r.merged_into is null and not r.is_hidden and r.business_status = 'open'
group by r.district, r.region
union all
select 'category'::text, null, top.name, top.sort_order, count(r.id)::int
from public.categories top
join public.categories c on coalesce(c.parent_id, c.id) = top.id
left join public.restaurants r
  on r.category_id = c.id and r.merged_into is null and not r.is_hidden and r.business_status = 'open'
where top.parent_id is null
group by top.id, top.name, top.sort_order;

-- 읽기만. 호스팅 프로젝트는 새 뷰에 권한을 주지 않으므로 직접 준다 (20261210000001_explicit_grants.sql).
revoke all on public.browse_counts from anon, authenticated;
grant select on public.browse_counts to anon, authenticated, service_role;
