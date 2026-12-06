-- 누가 무엇을 읽고 쓸 수 있나 (RLS, 열 권한, 함수 실행 권한)
begin;
select plan(24);

-- 로컬 DB에 e2e·화면 확인 데이터가 남아 있어도 결과가 같도록 비우고 시작한다.
-- 이 파일 전체가 한 트랜잭션이고 끝에 rollback 하므로 실제 데이터는 그대로 돌아온다.
truncate public.restaurants, public.reviews, public.review_tags, public.restaurant_scores,
  public.score_priors, public.reports cascade;

insert into auth.users (id, email, raw_app_meta_data) values
  ('11111111-1111-1111-1111-111111111111', 'a@test.local', '{"provider":"kakao"}'),
  ('22222222-2222-2222-2222-222222222222', 'b@test.local', '{"provider":"kakao"}');

select is(
  (select nickname from public.users where id = '11111111-1111-1111-1111-111111111111'),
  '평가자-111111',
  '가입하면 카카오 이름 대신 평가자-xxxxxx 닉네임이 생긴다'
);
select is(
  (select login_provider from public.users where id = '11111111-1111-1111-1111-111111111111'),
  'kakao',
  '로그인 방식이 저장된다'
);

insert into public.restaurants (name, address, district, region, category_id, price_band)
select '보이는 집', '서울 마포구 망원동 1-1', '마포구', '망원동', id, 2 from public.categories where name = '만두';
insert into public.restaurants (name, address, district, region, category_id, price_band, is_hidden)
select '숨긴 집', '서울 마포구 망원동 2-2', '마포구', '망원동', id, 2, true from public.categories where name = '만두';

select public.save_review('11111111-1111-1111-1111-111111111111',
  (select id from public.restaurants where name = '보이는 집'), 2::smallint, null, null, 'A의 평가', 5000, true, '{}', 10);
select public.save_review('22222222-2222-2222-2222-222222222222',
  (select id from public.restaurants where name = '보이는 집'), 1::smallint, null, null, 'B의 평가', 5000, true, '{}', 10);
update public.reviews set is_hidden = true where comment = 'A의 평가';
insert into public.reports (target_type, target_id, reason) values ('review', '1', '테스트 신고');

-- ── 로그인 안 한 사람 ──
set local role anon;
select is((select count(*)::int from public.restaurants), 1, '비로그인: 숨긴 가게는 안 보인다');
select is((select count(*)::int from public.reviews), 1, '비로그인: 숨긴 평가는 안 보인다');
select is((select count(*)::int from public.categories) > 0, true, '비로그인: 분류는 보인다');
select is((select count(*)::int from public.reports), 0, '비로그인: 신고는 안 보인다');
select is((select count(*)::int from public.score_priors), 0, '비로그인: 분류 평균(m)은 안 보인다');
select throws_ok($$ select is_valid from public.reviews $$, '42501', null, '비로그인: 유효 판정 열은 못 읽는다');
select throws_ok($$ select dwell_ms from public.reviews $$, '42501', null, '비로그인: 체류 시간 열은 못 읽는다');
select throws_ok($$ select login_provider from public.users $$, '42501', null, '비로그인: 로그인 방식 열은 못 읽는다');
select throws_ok(
  $$ insert into public.restaurants (name, address, district, region, category_id, price_band) values ('x', '서울 어딘가 1', '구', '동', 1, 1) $$,
  '42501', null, '비로그인: 가게를 직접 넣을 수 없다');
select throws_ok(
  $$ select public.save_review('22222222-2222-2222-2222-222222222222', 1, 5::smallint, null, null, null, 9999, true, '{}', 10) $$,
  '42501', null, '비로그인: 평가 저장 함수를 부를 수 없다');
select lives_ok(
  $$ select * from public.restaurant_tag_counts(1) $$,
  '비로그인: 태그 집계 함수는 부를 수 있다');

-- ── B로 로그인 ──
reset role;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}', true);

select is((select count(*)::int from public.reviews), 1, 'B: A의 숨긴 평가는 안 보인다');
select throws_ok($$ update public.reviews set taste_score = 5 where comment = 'B의 평가' $$, '42501', null, 'B: 자기 평가도 직접 고칠 수 없다 (서버 함수로만)');
select throws_ok(
  $$ insert into public.reviews (user_id, restaurant_id, taste_score, dwell_ms, is_valid) values ('22222222-2222-2222-2222-222222222222', 1, 5, 9999, true) $$,
  '42501', null, 'B: 평가를 직접 넣을 수 없다 (유효 판정을 스스로 정하지 못하게)');
select throws_ok(
  $$ select public.merge_restaurants(1, 2, 10) $$,
  '42501', null, 'B: 가게 합치기 함수를 부를 수 없다');
select throws_ok(
  $$ select public.refresh_score_priors(10) $$,
  '42501', null, 'B: 밤 계산 함수를 부를 수 없다');
select throws_ok($$ select * from private.admins $$, '42501', null, 'B: 운영자 목록을 볼 수 없다');
select is(public.am_i_admin(), false, 'B: 운영자가 아니다');

-- ── A로 로그인: 자기 숨긴 평가는 보인다 ──
select set_config('request.jwt.claims', '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}', true);
select is((select count(*)::int from public.reviews), 2, 'A: 운영자가 숨긴 자기 평가는 자기에게 보인다');

-- ── 운영자 ──
reset role;
insert into private.admins (user_id) values ('11111111-1111-1111-1111-111111111111');
set local role authenticated;
select is(public.am_i_admin(), true, 'A: 운영자 목록에 있으면 운영자다');

reset role;
select is(
  (select count(*)::int from pg_tables t where t.schemaname = 'public' and not t.rowsecurity),
  0, '모든 public 테이블에 RLS가 켜져 있다');
select is(
  (select count(*)::int from pg_policies where schemaname = 'public' and cmd <> 'SELECT'),
  0, '쓰기 정책이 하나도 없다 (쓰기는 서버만)');

select * from finish();
rollback;
