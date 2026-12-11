-- 홈의 동네·종류별 가게 수: 영업 중인 가게만, 숨김·합쳐진 가게 빼고, 하위 분류는 위 분류에 더한다
begin;
select plan(7);

truncate public.restaurants, public.reviews, public.review_tags, public.restaurant_scores,
  public.score_priors, public.reports cascade;

insert into public.restaurants (name, address, district, region, category_id, price_band)
select '만두집', '서울 마포구 망원동 1', '마포구', '망원동', id, 2 from public.categories where name = '만두';
insert into public.restaurants (name, address, district, region, category_id, price_band)
select '한식집', '서울 마포구 망원동 2', '마포구', '망원동', id, 2 from public.categories where name = '한식';
insert into public.restaurants (name, address, district, region, category_id, price_band, is_hidden)
select '숨긴 집', '서울 마포구 망원동 3', '마포구', '망원동', id, 2, true from public.categories where name = '한식';
insert into public.restaurants (name, address, district, region, category_id, price_band, business_status)
select '닫은 집', '서울 마포구 서교동 1', '마포구', '서교동', id, 2, 'closed' from public.categories where name = '한식';
insert into public.restaurants (name, address, district, region, category_id, price_band)
select '합쳐진 집', '서울 마포구 망원동 4', '마포구', '망원동', id, 2 from public.categories where name = '한식';
update public.restaurants set merged_into = (select id from public.restaurants where name = '한식집')
where name = '합쳐진 집';

select is(
  (select restaurant_count from public.browse_counts where kind = 'region' and name = '망원동'), 2,
  '동네: 숨긴 가게·합쳐진 가게는 세지 않는다');
select is(
  (select count(*)::int from public.browse_counts where kind = 'region' and name = '서교동'), 0,
  '동네: 폐업한 가게만 있는 동은 나오지 않는다');
select is(
  (select restaurant_count from public.browse_counts where kind = 'category' and name = '한식'), 2,
  '종류: 하위 분류(만두)의 가게도 위 분류(한식)에 더한다');
select is(
  (select restaurant_count from public.browse_counts where kind = 'category' and name = '중식'), 0,
  '종류: 가게가 없는 분류도 0으로 나온다');
select is(
  (select count(*)::int from public.browse_counts where kind = 'category'),
  (select count(*)::int from public.categories where parent_id is null),
  '종류: 맨 위 분류만 나온다');

set local role anon;
select is((select sum(restaurant_count)::int from public.browse_counts where kind = 'region'), 2, '비로그인도 읽는다');
reset role;

select is(
  (select bool_or(has_table_privilege(r, 'public.browse_counts', 'INSERT, UPDATE, DELETE')) from unnest(array['anon', 'authenticated']) r),
  false, '뷰에는 쓰기 권한이 없다');

select * from finish();
rollback;
