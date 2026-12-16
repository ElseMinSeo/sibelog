-- 계정 지우기: 평가를 지운다 (가게 점수는 주간 계산 때 다시 매긴다). 닉네임 겹침 막기.
begin;
select plan(8);

truncate public.restaurants, public.reviews, public.review_tags, public.restaurant_scores,
  public.score_priors, public.reports cascade;

insert into auth.users (id, email) values
  ('bbbbbbbb-0000-0000-0000-000000000001', 'leaver@test.local'),
  ('bbbbbbbb-0000-0000-0000-000000000002', 'stayer@test.local');

insert into public.restaurants (name, address, district, region, category_id, price_band)
select '손만두', '서울 서대문구 연희동 1', '서대문구', '연희동', id, 2 from public.categories where name = '만두';
create temp table ids as select (select id from public.restaurants where name = '손만두') r1;
grant select on ids to public;

-- 떠날 사람 5점(이유 태그 없이도 함수는 저장한다), 남을 사람 1점. 둘 다 유효.
select public.save_review('bbbbbbbb-0000-0000-0000-000000000001', (select r1 from ids), 5::smallint, null, null, null, 4000, true, '{}', 10);
select public.save_review('bbbbbbbb-0000-0000-0000-000000000002', (select r1 from ids), 1::smallint, null, null, null, 4000, true, '{}', 10);
select public.recompute_restaurant_score((select r1 from ids), 10);
select is((select review_count from public.restaurant_scores where restaurant_id = (select r1 from ids)), 2, '지우기 전 유효 평가 2개');

select is(public.delete_user_reviews('bbbbbbbb-0000-0000-0000-000000000001', 10), 1, '지운 평가 개수를 돌려준다');
select is((select review_count from public.restaurant_scores where restaurant_id = (select r1 from ids)), 2, '지워도 주간 계산 전에는 점수가 그대로다');
select public.recompute_restaurant_score((select r1 from ids), 10);
select is((select review_count from public.restaurant_scores where restaurant_id = (select r1 from ids)), 1, '주간 계산 때 지운 평가가 빠진다');
select is((select dist_5 from public.restaurant_scores where restaurant_id = (select r1 from ids)), 0, '지운 평가는 분포에서도 빠진다');
select is(public.delete_user_reviews('bbbbbbbb-0000-0000-0000-000000000001', 10), 0, '평가가 없으면 0');

-- 직접 고른 닉네임은 대소문자 상관없이 겹칠 수 없다
update public.users set nickname = 'Mandu', nickname_changed_at = now() where id = 'bbbbbbbb-0000-0000-0000-000000000001';
select throws_ok(
  $$ update public.users set nickname = 'mandu', nickname_changed_at = now() where id = 'bbbbbbbb-0000-0000-0000-000000000002' $$,
  '23505', null, '직접 고른 닉네임은 겹칠 수 없다');

-- 손님·로그인 사용자는 부를 수 없다
set local role authenticated;
select throws_ok(
  $$ select public.delete_user_reviews('bbbbbbbb-0000-0000-0000-000000000002', 10) $$,
  '42501', null, '로그인 사용자는 평가 지우기 함수를 부를 수 없다');
reset role;

select * from finish();
rollback;
