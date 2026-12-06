-- 목록 뷰: 숨긴 가게·합쳐진 가게는 안 보이고, 읽기만 된다
begin;
select plan(6);

-- 로컬 DB에 e2e·화면 확인 데이터가 남아 있어도 결과가 같도록 비우고 시작한다.
-- 이 파일 전체가 한 트랜잭션이고 끝에 rollback 하므로 실제 데이터는 그대로 돌아온다.
truncate public.restaurants, public.reviews, public.review_tags, public.restaurant_scores,
  public.score_priors, public.reports cascade;

insert into public.restaurants (name, address, district, region, category_id, price_band)
select '보이는 집', '서울 마포구 망원동 1', '마포구', '망원동', id, 2 from public.categories where name = '만두';
insert into public.restaurants (name, address, district, region, category_id, price_band, is_hidden)
select '숨긴 집', '서울 마포구 망원동 2', '마포구', '망원동', id, 2, true from public.categories where name = '만두';
insert into public.restaurants (name, address, district, region, category_id, price_band)
select '합쳐진 집', '서울 마포구 망원동 3', '마포구', '망원동', id, 2 from public.categories where name = '만두';
update public.restaurants set merged_into = (select id from public.restaurants where name = '보이는 집')
where name = '합쳐진 집';

select is((select array_agg(name)::text[] from public.restaurant_list), array['보이는 집'], '서버(전체 권한)에서도 숨긴 가게·합쳐진 가게는 목록에 없다');
select is((select review_count from public.restaurant_list where name = '보이는 집'), 0, '평가가 없으면 0건, 점수는 null');
select is((select category_name from public.restaurant_list where name = '보이는 집'), '만두', '분류 이름이 붙는다');

set local role anon;
select is((select count(*)::int from public.restaurant_list), 1, '비로그인도 목록을 읽는다');
select throws_ok(
  $$ insert into public.restaurant_list (name) values ('x') $$,
  null, null, '비로그인: 뷰로 가게를 넣을 수 없다');
reset role;

select is(
  (select bool_or(has_table_privilege(r, 'public.restaurant_list', 'INSERT, UPDATE, DELETE')) from unnest(array['anon', 'authenticated']) r),
  false, '뷰에는 쓰기 권한이 없다');

select * from finish();
rollback;
