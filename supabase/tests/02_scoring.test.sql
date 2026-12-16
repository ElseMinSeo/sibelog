-- 점수 계산, 평가 저장, 주간 계산, 가게 합치기, 슬러그 (기대값은 손으로 계산)
begin;
select plan(31);

-- 로컬 DB에 e2e·화면 확인 데이터가 남아 있어도 결과가 같도록 비우고 시작한다.
-- 이 파일 전체가 한 트랜잭션이고 끝에 rollback 하므로 실제 데이터는 그대로 돌아온다.
truncate public.restaurants, public.reviews, public.review_tags, public.restaurant_scores,
  public.score_priors, public.reports cascade;

insert into auth.users (id, email) values
  ('aaaaaaaa-0000-0000-0000-000000000001', 'u1@test.local'),
  ('aaaaaaaa-0000-0000-0000-000000000002', 'u2@test.local'),
  ('aaaaaaaa-0000-0000-0000-000000000003', 'u3@test.local');

-- 만두 가게 R1, 국밥 가게 R2, 국밥 가게 R3(합치기용)
insert into public.restaurants (name, address, district, region, category_id, price_band)
select '손만두', '서울 서대문구 연희동 1', '서대문구', '연희동', id, 2 from public.categories where name = '만두';
insert into public.restaurants (name, address, district, region, category_id, price_band)
select '할매국밥', '서울 서대문구 연희동 2', '서대문구', '연희동', id, 1 from public.categories where name = '국밥·탕';
insert into public.restaurants (name, address, district, region, category_id, price_band)
select '할매 국밥(본점)', '서울 서대문구 연희동 2-1', '서대문구', '연희동', id, 1 from public.categories where name = '국밥·탕';

create temp table ids as select
  (select id from public.restaurants where name = '손만두') r1,
  (select id from public.restaurants where name = '할매국밥') r2,
  (select id from public.restaurants where name = '할매 국밥(본점)') r3,
  (select id from public.tags where label = '재료가 좋음') t_common,
  (select id from public.tags where label = '만두피가 얇음') t_mandu,
  (select id from public.tags where label = '국물이 진함') t_gukbap;
grant select on ids to public;

-- ── 슬러그 ──
select is((select slug from public.restaurants where id = (select r1 from ids)),
  (select r1 from ids)::text || '-연희동-손만두', '슬러그는 id-동-이름');
select is((select slug from public.restaurants where id = (select r3 from ids)),
  (select r3 from ids)::text || '-연희동-할매-국밥-본점', '슬러그에서 띄어쓰기와 괄호는 -로 바뀐다');
update public.restaurants set name = '연희 손만두' where id = (select r1 from ids);
select is((select slug from public.restaurants where id = (select r1 from ids)),
  (select r1 from ids)::text || '-연희동-연희-손만두', '이름을 바꾸면 슬러그도 바뀐다');

-- ── 분류는 2단계까지 ──
select throws_ok(
  $$ insert into public.categories (name, parent_id) select '3단계', id from public.categories where name = '만두' $$,
  'P0001', '분류는 2단계까지만 만들 수 있습니다', '분류를 3단계로 만들 수 없다');

-- ── 평가 저장 ──
-- R2를 먼저: u1=0점(유효)
select public.save_review('aaaaaaaa-0000-0000-0000-000000000001', (select r2 from ids), 0::smallint, null, null, null, 4000, true, array[(select t_gukbap from ids)], 10);
-- R1: u1=1점(유효), u2=2점(유효, 재방문 예), u3=5점(무효: 너무 빠름)
select public.save_review('aaaaaaaa-0000-0000-0000-000000000001', (select r1 from ids), 1::smallint, null, false, null, 4000, true, array[(select t_common from ids)], 10);
select public.save_review('aaaaaaaa-0000-0000-0000-000000000002', (select r1 from ids), 2::smallint, 3::smallint, true, '피가 얇다', 4000, true, array[(select t_mandu from ids)], 10);
select public.save_review('aaaaaaaa-0000-0000-0000-000000000003', (select r1 from ids), 5::smallint, null, null, null, 800, false, array[(select t_common from ids)], 10);

-- 저장만으로는 가게 점수가 바뀌지 않는다 (매주 목요일에 한꺼번에 계산한다)
select is((select count(*)::int from public.restaurant_scores), 0, '평가를 저장해도 가게 점수는 바로 바뀌지 않는다');
select public.recompute_restaurant_score((select r1 from ids), 10);

-- 분류 평균 계산 전: m = 그 순간의 유효 리뷰 전체 평균 = (0+1+2)/3 = 1
-- R1: S = (10×1 + 1+2) / (10+2) = 13/12 = 1.0833
select is((select bayesian_score from public.restaurant_scores where restaurant_id = (select r1 from ids)),
  1.0833::numeric(6,4), '베이지안 점수: (C×m + 합) / (C + 개수), 유효 리뷰만');
select is((select review_count from public.restaurant_scores where restaurant_id = (select r1 from ids)),
  2, '무효 리뷰는 개수에 안 들어간다');
select is((select raw_mean from public.restaurant_scores where restaurant_id = (select r1 from ids)),
  1.5::numeric(6,4), '단순 평균 = (1+2)/2');
select is(
  (select array[dist_0, dist_1, dist_2, dist_3, dist_4, dist_5] from public.restaurant_scores where restaurant_id = (select r1 from ids)),
  array[0, 1, 1, 0, 0, 0], '분포: 무효인 5점은 빠진다');
select is((select revisit_rate from public.restaurant_scores where restaurant_id = (select r1 from ids)),
  0.5::numeric(5,4), '재방문 비율 = 답한 사람 중 예 (1/2)');
select is((select valid_review_count from public.users where id = 'aaaaaaaa-0000-0000-0000-000000000001'),
  2, '사용자 유효 리뷰 수가 바뀐다');
select is((select valid_review_count from public.users where id = 'aaaaaaaa-0000-0000-0000-000000000003'),
  0, '무효 리뷰는 사용자 유효 리뷰 수에 안 들어간다');

-- 태그 집계는 유효 리뷰만
select is(
  (select count from public.restaurant_tag_counts((select r1 from ids)) where label = '재료가 좋음'),
  1::bigint, '태그 집계: 무효 리뷰의 태그는 빠진다');

-- 같은 사람이 다시 저장하면 고친다 (한 사람 한 가게 한 건)
select public.save_review('aaaaaaaa-0000-0000-0000-000000000001', (select r1 from ids), 3::smallint, null, true, '다시 가 보니', 5000, true, array[(select t_mandu from ids), (select t_common from ids)], 10);
select is((select count(*)::int from public.reviews where restaurant_id = (select r1 from ids) and user_id = 'aaaaaaaa-0000-0000-0000-000000000001'),
  1, '다시 저장해도 한 건이다');
select is((select taste_score::int from public.reviews where restaurant_id = (select r1 from ids) and user_id = 'aaaaaaaa-0000-0000-0000-000000000001'),
  3, '다시 저장하면 점수가 바뀐다');
select is((select count(*)::int from public.review_tags rt join public.reviews v on v.id = rt.review_id
           where v.restaurant_id = (select r1 from ids) and v.user_id = 'aaaaaaaa-0000-0000-0000-000000000001'),
  2, '다시 저장하면 태그가 새 목록으로 바뀐다');
select is((select bayesian_score from public.restaurant_scores where restaurant_id = (select r1 from ids)),
  1.0833::numeric(6,4), '고쳐도 주간 계산 전에는 점수가 그대로다');
select public.recompute_restaurant_score((select r1 from ids), 10);
-- m = (3+2+0)/3 = 5/3, R1: (10×5/3 + 5)/12 = (50/3 + 15/3)/12 = 65/36 = 1.8056
select is((select bayesian_score from public.restaurant_scores where restaurant_id = (select r1 from ids)),
  1.8056::numeric(6,4), '고친 평가로 점수가 다시 계산된다');

-- 쓸 수 없는 태그, 숨긴 가게
select throws_ok(
  format($$ select public.save_review('aaaaaaaa-0000-0000-0000-000000000002', %s, 2::smallint, null, null, null, 4000, true, array[%s]::bigint[], 10) $$,
    (select r1 from ids), (select t_gukbap from ids)),
  '22023', null, '만두 가게에 국밥 전용 태그를 붙일 수 없다');
update public.restaurants set is_hidden = true where id = (select r2 from ids);
select throws_ok(
  format($$ select public.save_review('aaaaaaaa-0000-0000-0000-000000000002', %s, 2::smallint, null, null, null, 4000, true, '{}', 10) $$, (select r2 from ids)),
  'P0002', null, '숨긴 가게에는 평가를 저장할 수 없다');
update public.restaurants set is_hidden = false where id = (select r2 from ids);

-- ── 주간 계산: 분류 평균 m ──
select is(public.refresh_score_priors(10), 3, '주간 계산은 모든 가게를 다시 계산한다');
select is((select mean from public.score_priors where category_id = (select category_id from public.restaurants where id = (select r1 from ids))),
  2.5::numeric(6,4), '만두 분류 평균 = (3+2)/2');
-- R1: (10×2.5 + 5) / 12 = 30/12 = 2.5
select is((select bayesian_score from public.restaurant_scores where restaurant_id = (select r1 from ids)),
  2.5::numeric(6,4), '주간 계산 뒤에는 그 분류의 평균을 m으로 쓴다');
-- R2: 국밥 분류 평균 0 → (10×0 + 0)/11 = 0
select is((select bayesian_score from public.restaurant_scores where restaurant_id = (select r2 from ids)),
  0::numeric(6,4), '0점도 점수다 (국밥 분류 평균 0)');
select is((select bayesian_score from public.restaurant_scores where restaurant_id = (select r3 from ids)),
  null, '유효 리뷰가 없는 가게는 점수가 없다');

-- ── 가게 합치기: R3 → R2 ──
-- u1은 R2(0점)와 R3(4점, 더 최근)를 모두 평가 → R3 쪽 4점이 남아야 한다
-- u2는 R3에만 평가(1점) → R2로 옮겨진다
select public.save_review('aaaaaaaa-0000-0000-0000-000000000001', (select r3 from ids), 4::smallint, null, null, '본점이 낫다', 4000, true, '{}', 10);
select public.save_review('aaaaaaaa-0000-0000-0000-000000000002', (select r3 from ids), 1::smallint, null, null, null, 4000, true, '{}', 10);
update public.reviews set updated_at = now() - interval '1 day' where restaurant_id = (select r2 from ids);

select public.merge_restaurants((select r3 from ids), (select r2 from ids), 10);
select is((select merged_into from public.restaurants where id = (select r3 from ids)),
  (select r2 from ids), '합쳐진 가게는 남은 가게를 가리킨다');
select is((select count(*)::int from public.reviews where restaurant_id = (select r3 from ids)),
  0, '합쳐진 가게에는 평가가 남지 않는다');
select is(
  (select array_agg(taste_score order by taste_score)::int[] from public.reviews where restaurant_id = (select r2 from ids)),
  array[1, 4], '같은 사람의 평가는 더 최근 것 하나만 남고, 나머지는 옮겨진다');
-- R2 유효 리뷰 1,4 / m = 국밥 분류 평균(주간 계산 값) 0 → (0 + 5)/12 = 0.4167
select is((select bayesian_score from public.restaurant_scores where restaurant_id = (select r2 from ids)),
  0.4167::numeric(6,4), '합친 뒤 남은 가게 점수가 다시 계산된다');
select is((select valid_review_count from public.users where id = 'aaaaaaaa-0000-0000-0000-000000000001'),
  2, '합치다 지워진 평가는 사용자 유효 리뷰 수에서 빠진다 (R1, R2)');
select throws_ok(
  format($$ select public.merge_restaurants(%s, %s, 10) $$, (select r3 from ids), (select r2 from ids)),
  'P0002', null, '이미 합쳐진 가게는 다시 합칠 수 없다');

select * from finish();
rollback;
