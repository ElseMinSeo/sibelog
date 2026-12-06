-- 공공데이터 가게 (SPEC §7-1): 출처·인허가 번호·영업 상태, 가져오기, 폐업 가게, 중복 후보, 합치기
begin;
select plan(28);

-- 로컬 DB에 e2e·화면 확인 데이터가 남아 있어도 결과가 같도록 비우고 시작한다 (끝에 rollback).
truncate public.restaurants, public.reviews, public.review_tags, public.restaurant_scores,
  public.score_priors, public.reports cascade;

insert into auth.users (id, email) values ('cccccccc-0000-0000-0000-000000000001', 'p1@test.local');

create temp table cat as select
  (select id from public.categories where name = '만두') mandu,
  (select id from public.categories where name = '한식' and parent_id is null) hansik;
grant select on cat to public;

-- ── 열과 제약 ──
insert into public.restaurants (name, address, district, region, category_id, price_band)
select '사용자집', '서울 마포구 망원동 1', '마포구', '망원동', mandu, 2 from cat;
select is((select source from public.restaurants where name = '사용자집'), 'user', '사용자가 등록한 가게는 source = user');
select is((select business_status from public.restaurants where name = '사용자집'), 'open', '처음에는 영업 중');
select throws_ok(
  $$ insert into public.restaurants (name, address, district, region, category_id) select '가격없음', '서울 마포구 망원동 2', '마포구', '망원동', mandu from cat $$,
  '23514', null, '사용자 등록 가게는 가격대가 있어야 한다');
select lives_ok(
  $$ insert into public.restaurants (name, address, district, region, category_id, source, license_no) select '공공가격없음', '서울 마포구 망원동 3', '마포구', '망원동', hansik, 'public_data', 'TEST-0' from cat $$,
  '공공데이터 가게는 가격대가 없어도 된다');
select throws_ok(
  $$ insert into public.restaurants (name, address, district, region, category_id, price_band, lat) select '좌표반쪽', '서울 마포구 망원동 4', '마포구', '망원동', mandu, 2, 37.5 from cat $$,
  '23514', null, '위도만 있고 경도가 없으면 안 된다');
select throws_ok(
  $$ insert into public.restaurants (name, address, district, region, category_id, price_band, lat, lng) select '바다', '서울 마포구 망원동 5', '마포구', '망원동', mandu, 2, 0, 0 from cat $$,
  '23514', null, '한국 밖 좌표는 안 된다 (좌표 변환 실수를 막는다)');

-- ── 가져오기 ──
select is(
  public.import_public_restaurants(jsonb_build_array(
    jsonb_build_object('license_no', 'L-1', 'name', '연희 손만두', 'address', '서울특별시 서대문구 연희로 1 (연희동)', 'district', '서대문구', 'region', '연희동', 'lat', 37.566, 'lng', 126.93, 'category_id', (select mandu from cat), 'business_status', 'open'),
    jsonb_build_object('license_no', 'L-2', 'name', '망원 국밥', 'address', '서울특별시 마포구 망원로 2 (망원동)', 'district', '마포구', 'region', '망원동', 'lat', null, 'lng', null, 'category_id', (select hansik from cat), 'business_status', 'open'),
    jsonb_build_object('license_no', 'L-3', 'name', '문 닫은 집', 'address', '서울특별시 마포구 망원로 3 (망원동)', 'district', '마포구', 'region', '망원동', 'lat', null, 'lng', null, 'category_id', (select hansik from cat), 'business_status', 'closed'),
    jsonb_build_object('license_no', 'L-2', 'name', '망원 국밥', 'address', '서울특별시 마포구 망원로 2 (망원동)', 'district', '마포구', 'region', '망원동', 'lat', null, 'lng', null, 'category_id', (select hansik from cat), 'business_status', 'open'),
    jsonb_build_object('license_no', 'L-4', 'name', '망원 호프', 'address', '서울특별시 마포구 망원로 4 (망원동)', 'district', '마포구', 'region', '망원동', 'lat', null, 'lng', null, 'category_id', null, 'business_status', 'open')
  )),
  '{"inserted": 2, "updated": 0}'::jsonb,
  '새로 가져올 때는 영업 중인 가게만 넣는다 (폐업은 빼고, 같은 번호가 두 번 와도 한 번)');
select is(
  (select row(source, lat, lng, slug)::text from public.restaurants where license_no = 'L-1'),
  row('public_data', 37.566::float8, 126.93::float8, (select id from public.restaurants where license_no = 'L-1')::text || '-연희동-연희-손만두')::text,
  '공공데이터 가게: 출처, 좌표, 슬러그');
select is((select count(*)::int from public.restaurants where license_no = 'L-3'), 0, '폐업한 가게는 새로 넣지 않는다');
select is((select count(*)::int from public.restaurants where license_no = 'L-4'), 0, '분류를 정하지 못한 가게(술집 등)는 새로 넣지 않는다');

-- 다시 가져오기: 폐업 반영, 이름·분류는 덮어쓰지 않는다 (운영자가 고쳤을 수 있다)
select is(
  public.import_public_restaurants(jsonb_build_array(
    jsonb_build_object('license_no', 'L-1', 'name', '(주)연희손만두 본점', 'address', '서울특별시 서대문구 연희로 1 (연희동)', 'district', '서대문구', 'region', '연희동', 'lat', 37.566, 'lng', 126.93, 'category_id', (select hansik from cat), 'business_status', 'closed'),
    jsonb_build_object('license_no', 'L-2', 'name', '망원 국밥', 'address', '서울특별시 마포구 망원로 2 (망원동)', 'district', '마포구', 'region', '망원동', 'lat', null, 'lng', null, 'category_id', (select hansik from cat), 'business_status', 'open')
  )),
  '{"inserted": 0, "updated": 1}'::jsonb,
  '바뀐 가게만 고친다');
select is((select business_status from public.restaurants where license_no = 'L-1'), 'closed', '폐업이 반영된다');
select is((select name from public.restaurants where license_no = 'L-1'), '연희 손만두', '다시 가져와도 이름은 그대로');
select is((select category_id from public.restaurants where license_no = 'L-1'), (select mandu from cat), '다시 가져와도 분류는 그대로');

-- ── 폐업한 가게에는 평가를 남길 수 없다 (평가는 남긴다) ──
select throws_ok(
  format($$ select public.save_review('cccccccc-0000-0000-0000-000000000001', %s, 2::smallint, null, null, null, 4000, true, '{}', 10) $$,
    (select id from public.restaurants where license_no = 'L-1')),
  '55000', null, '폐업한 가게에는 평가를 저장할 수 없다');
select is(
  (select business_status from public.restaurant_list where id = (select id from public.restaurants where license_no = 'L-1')),
  'closed', '목록 뷰에 영업 상태가 있다 (폐업 가게도 목록에는 남는다)');

-- 다시 영업하면 되돌린다
select is(
  public.import_public_restaurants(jsonb_build_array(
    jsonb_build_object('license_no', 'L-1', 'name', '연희 손만두', 'address', '서울특별시 서대문구 연희로 1 (연희동)', 'district', '서대문구', 'region', '연희동', 'lat', 37.566, 'lng', 126.93, 'category_id', (select mandu from cat), 'business_status', 'open')
  )) ->> 'updated',
  '1', '다시 영업하면 영업 중으로 돌아간다');

-- ── 중복 후보: 같은 시·군·구에 가게가 아주 많아도 비슷한 이름을 찾는다 ──
insert into public.restaurants (name, address, district, region, category_id, source, license_no)
select '채움식당' || g, '서울특별시 강남구 테헤란로 ' || g, '강남구', '역삼동', hansik, 'public_data', 'FILL-' || g
from cat, generate_series(1, 1500) g;
insert into public.restaurants (name, address, district, region, category_id, source, license_no)
select '할매 국밥(본점)', '서울특별시 강남구 테헤란로 9999', '강남구', '역삼동', hansik, 'public_data', 'GUKBAP' from cat;
insert into public.restaurants (name, address, district, region, category_id, source, license_no)
select '국밥천국', '서울특별시 강남구 테헤란로 8888', '강남구', '역삼동', hansik, 'public_data', 'GUKBAP-2' from cat;
insert into public.restaurants (name, address, district, region, category_id, source, license_no)
select '할매국밥', '서울특별시 마포구 망원로 77', '마포구', '망원동', hansik, 'public_data', 'GUKBAP-MAPO' from cat;

select is(
  (select array_agg(name order by name) from public.duplicate_candidates('강남구', '할매국밥', 5)),
  array['국밥천국', '할매 국밥(본점)'],
  '천오백 곳 사이에서도 띄어쓰기·괄호를 무시하고 겹치는 글자가 있는 가게를 찾는다 (다른 구는 빼고)');
select is(
  (select name from public.duplicate_candidates('강남구', '할매 국밥집', 1)),
  '할매 국밥(본점)', '겹치는 글자가 많은 가게가 먼저 나온다 (할매·매국·국밥 > 국밥)');
select is((select count(*)::int from public.duplicate_candidates('강남구', '!!', 5)), 0, '글자가 없으면 후보도 없다');

-- ── 합치기: 공공데이터 연결(인허가 번호·좌표)은 남길 가게로 옮긴다 ──
insert into public.restaurants (name, address, district, region, category_id, price_band)
select '연희 손만두집', '서울 서대문구 연희동 1', '서대문구', '연희동', mandu, 2 from cat;
select public.merge_restaurants(
  (select id from public.restaurants where license_no = 'L-1'),
  (select id from public.restaurants where name = '연희 손만두집'), 10);
select is(
  (select row(license_no, lat, lng)::text from public.restaurants where name = '연희 손만두집'),
  row('L-1', 37.566::float8, 126.93::float8)::text,
  '남길 가게에 인허가 번호와 좌표가 옮겨진다');
select is((select license_no from public.restaurants where name = '연희 손만두' and merged_into is not null), null, '없앤 가게에는 인허가 번호가 남지 않는다');
select is(
  public.import_public_restaurants(jsonb_build_array(
    jsonb_build_object('license_no', 'L-1', 'name', '연희 손만두', 'address', '서울특별시 서대문구 연희로 1 (연희동)', 'district', '서대문구', 'region', '연희동', 'lat', 37.566, 'lng', 126.93, 'category_id', (select mandu from cat), 'business_status', 'closed')
  )) ->> 'updated',
  '1', '합친 뒤 다시 가져오면 남은 가게가 갱신된다');
select is((select business_status from public.restaurants where name = '연희 손만두집'), 'closed', '남은 가게에 폐업이 반영된다');

-- ── 권한 ──
set local role anon;
select throws_ok($$ select public.import_public_restaurants('[]'::jsonb) $$, '42501', null, '비로그인: 가져오기 함수를 부를 수 없다');
reset role;
set local role authenticated;
select throws_ok($$ select public.import_public_restaurants('[]'::jsonb) $$, '42501', null, '로그인: 가져오기 함수를 부를 수 없다');
select throws_ok($$ select * from public.duplicate_candidates('강남구', '국밥', 5) $$, '42501', null, '로그인: 중복 후보 함수는 서버만 부른다');
reset role;
select is(
  (select bool_and(has_function_privilege('service_role', p, 'EXECUTE'))
   from unnest(array['public.import_public_restaurants(jsonb)', 'public.duplicate_candidates(text,text,integer)']) p),
  true, '서버(service_role)는 부를 수 있다');

select * from finish();
rollback;
