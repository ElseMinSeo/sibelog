-- 밤·낮 테마별 분류 노출: 단계 칸, 주점·바 분류, 홈 추천 후보(home_candidates)
begin;
select plan(13);

truncate public.restaurants, public.reviews, public.review_tags, public.restaurant_scores,
  public.score_priors, public.reports cascade;

-- ── 단계 칸과 처음 값 ──
select is(
  (select (day_exposure, night_exposure)::text from public.categories where parent_id is null and name = '주점·바'), '(1,3)',
  '주점·바: 낮 적게, 밤 많이');
select is(
  (select (day_exposure, night_exposure)::text from public.categories where parent_id is null and name = '카페·디저트'), '(3,1)',
  '카페·디저트: 낮 많이, 밤 적게');
select is(
  (select count(*)::int from public.categories c join public.categories p on p.id = c.parent_id where p.name = '주점·바'), 3,
  '주점·바에 하위 분류 세 개');
select throws_ok(
  $$ update public.categories set night_exposure = 4 where name = '한식' $$, '23514', null,
  '단계는 0~3만');

-- ── 후보: 가게 ──
-- 한식(위)·만두(한식 아래)·주점: 평가 있는 가게 / 없는 가게 / 닫은 가게 / 숨긴 가게
insert into public.restaurants (name, address, district, region, category_id, price_band)
select x.name, '서울 마포구 망원동 1', '마포구', '망원동', c.id, 2
from (values ('한식4', '한식'), ('만두3', '만두'), ('한식2', '한식'), ('주점1', '호프·포차'), ('한식새', '한식'), ('주점새', '이자카야')) as x (name, cat)
join public.categories c on c.name = x.cat;
insert into public.restaurants (name, address, district, region, category_id, price_band, business_status)
select '닫은 주점', '서울 마포구 망원동 2', '마포구', '망원동', id, 2, 'closed' from public.categories where name = '호프·포차';
insert into public.restaurants (name, address, district, region, category_id, price_band, is_hidden)
select '숨긴 한식', '서울 마포구 망원동 3', '마포구', '망원동', id, 2, true from public.categories where name = '한식';
insert into public.restaurant_scores (restaurant_id, review_count, bayesian_score)
select r.id, 1, x.score from (values ('한식4', 4.0), ('만두3', 3.0), ('한식2', 2.0), ('주점1', 1.0), ('닫은 주점', 4.5), ('숨긴 한식', 4.9)) as x (name, score)
join public.restaurants r on r.name = x.name;

select is(
  (select string_agg(name, ' ' order by bayesian_score desc) from public.home_candidates(10) where rated),
  '한식4 만두3 한식2 주점1',
  '평가 있는 가게: 점수 순, 닫은 가게·숨긴 가게는 빼고');
select is(
  (select string_agg(name, ' ' order by name) from public.home_candidates(10) where not rated),
  '주점새 한식새',
  '평가 없는 가게는 따로');
select is(
  (select string_agg(distinct c.name, ' ') from public.home_candidates(10) h join public.categories c on c.id = h.top_category_id),
  '주점·바 한식',
  'top_category_id는 맨 위 분류 (만두 → 한식, 호프·포차·이자카야 → 주점·바)');
select is(
  (select string_agg(name, ' ') from (select name from public.home_candidates(2) where rated) x),
  '한식4 만두3 주점1',
  '맨 위 분류마다 앞에서 p_per_category곳만 (한식은 2곳, 주점·바는 1곳), 돌려주는 순서는 점수 순');
select is(
  (select count(*)::int from public.home_candidates(0)), 4,
  'p_per_category가 0 이하면 1로 본다 (평가 있는·없는 목록마다 분류당 1곳)');

-- ── 권한 ──
set local role anon;
select is(
  (select count(*)::int from public.home_candidates(10)), 6,
  '비로그인도 후보를 읽는다');
select is(
  (select night_exposure from public.categories where parent_id is null and name = '주점·바'), 3::smallint,
  '비로그인도 단계를 읽는다');
do $$ begin update public.categories set night_exposure = 0 where name = '주점·바'; exception when insufficient_privilege then null; end $$;
reset role;
select is(
  (select night_exposure from public.categories where parent_id is null and name = '주점·바'), 3::smallint,
  '비로그인은 단계를 못 바꾼다');

set local role authenticated;
do $$ begin update public.categories set night_exposure = 0 where name = '주점·바'; exception when insufficient_privilege then null; end $$;
reset role;
select is(
  (select night_exposure from public.categories where parent_id is null and name = '주점·바'), 3::smallint,
  '로그인 사용자도 단계를 못 바꾼다 (운영자 화면은 서버 키로 쓴다)');

select * from finish();
rollback;
