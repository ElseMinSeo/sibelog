-- 밤·낮 테마별 분류 노출 (사용자 요청 2026-12-16).
-- 홈의 추천 목록("점수 높은 가게", "첫 평가를 기다리는 가게")에서 분류마다 몇 곳씩 넣을지와 "종류로 찾기" 순서가
-- 지금 테마에 따라 달라진다. 단계: 0 빼기, 1 적게, 2 보통, 3 많이. 맨 위 분류에만 쓴다 (하위 분류는 위 분류를 따른다).
-- 운영자 화면에서 고친다. 몫 계산은 src/lib/exposure.ts.

alter table public.categories
  add column day_exposure smallint not null default 2 check (day_exposure between 0 and 3),
  add column night_exposure smallint not null default 2 check (night_exposure between 0 and 3);

-- 밤에 많이 찾는 분류. 공공데이터 업태 대응표(src/config/public-data.ts)에는 아직 없어 직접 등록한 가게부터 들어간다.
insert into public.categories (name, sort_order) values ('주점·바', 80);
insert into public.categories (name, parent_id, sort_order)
select c.name, p.id, c.sort_order
from (values ('호프·포차', 1), ('이자카야', 2), ('와인·칵테일 바', 3)) as c (name, sort_order)
join public.categories p on p.name = '주점·바' and p.parent_id is null;

-- 처음 값 (사용자 예: 낮에는 식당·카페, 밤에는 주점·바 위주). 운영자 화면에서 바꾼다.
update public.categories set day_exposure = 3, night_exposure = 1 where parent_id is null and name = '카페·디저트';
update public.categories set day_exposure = 1, night_exposure = 3 where parent_id is null and name = '주점·바';
update public.categories set night_exposure = 1 where parent_id is null and name in ('중식', '일식', '양식', '아시아', '분식');

-- 홈 추천 후보: 맨 위 분류마다 앞에서 p_per_category곳씩 (영업 중인 가게만).
-- 평가가 있는 가게(rated)는 점수 순, 없는 가게는 직접 등록한 가게·새 가게 순. 몇 곳씩 고를지는 서버 코드가 정한다.
-- 분류마다 따로 자르는 까닭: 점수 순 앞 몇십 곳에 주점이 없어도 밤에는 주점을 보여 줄 수 있게.
-- shortcut: 부를 때마다 영업 중인 가게 전체에 순번을 매긴다. 가게가 수십만 곳이 되면 미리 계산해 둔 표로 바꾼다.
create function public.home_candidates(p_per_category int default 10)
returns table (
  rated boolean,
  top_category_id bigint,
  id bigint,
  slug text,
  name text,
  region text,
  district text,
  category_name text,
  price_band smallint,
  review_count int,
  bayesian_score numeric,
  business_status text
)
language sql
stable
security invoker
set search_path = ''
as $$
  select x.rated, x.top_category_id, x.id, x.slug, x.name, x.region, x.district, x.category_name,
    x.price_band, x.review_count, x.bayesian_score, x.business_status
  from (
    select l.*, l.review_count > 0 as rated, coalesce(c.parent_id, c.id) as top_category_id,
      row_number() over (
        partition by l.review_count > 0, coalesce(c.parent_id, c.id)
        order by l.bayesian_score desc nulls last, l.review_count desc, l.source desc, l.created_at desc, l.id
      ) as rn
    from public.restaurant_list l
    join public.categories c on c.id = l.category_id
    where l.business_status = 'open'
  ) x
  where x.rn <= least(greatest(p_per_category, 1), 50)
  order by x.rated desc, x.bayesian_score desc nulls last, x.review_count desc, x.source desc, x.created_at desc, x.id
$$;

grant execute on function public.home_candidates(int) to anon, authenticated, service_role;
