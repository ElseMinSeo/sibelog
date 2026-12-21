-- 평가자 등급 (20261221000002_tiers.sql). 기대값은 손으로 계산했다 (docs/plans/2026-12-21-tiers.md의 예와 같은 식).
begin;
select plan(39);

truncate public.restaurants, public.reviews, public.review_tags, public.restaurant_scores,
  public.score_priors, public.reports cascade;

insert into auth.users (id, email) values
  ('eeeeeeee-0000-0000-0000-000000000001', 'u1@test.local'),
  ('eeeeeeee-0000-0000-0000-000000000002', 'u2@test.local'),
  ('eeeeeeee-0000-0000-0000-000000000003', 'u3@test.local'),
  ('eeeeeeee-0000-0000-0000-000000000004', 'u4@test.local');

-- 만두 M1~M3, 국밥 G1·G2 (한식), 라멘 J1 (일식), 파스타 P1·N1~N3 (양식), 숨긴 만두 H
insert into public.restaurants (name, address, district, region, category_id, price_band, is_hidden, business_status)
select n, '서울 마포구 망원동 1', '마포구', '망원동', (select id from public.categories where name = c), b, h, st
from (values
  ('만두1', '만두', 1, false, 'open'), ('만두2', '만두', 2, false, 'open'), ('만두3', '만두', 1, false, 'open'),
  ('국밥1', '국밥·탕', 1, false, 'open'), ('국밥2', '국밥·탕', 1, false, 'open'), ('라멘1', '라멘', 3, false, 'open'),
  ('파스타1', '파스타·피자', 4, false, 'open'), ('새집1', '파스타·피자', 3, false, 'open'), ('새집2', '파스타·피자', 3, false, 'open'),
  ('닫은집', '파스타·피자', 3, false, 'closed'), ('숨긴집', '만두', 1, true, 'open')
) as t (n, c, b, h, st);

-- u1: 유효 4건 (만두1 2점 12-01 월, 만두2 4점 12-07 일 23시, 국밥1 2점 12-08 월 0시 30분, 라멘1 5점), 무효 1건, 숨긴 평가 1건
-- u2: 유효 6건, 무효 1건, 숨긴 평가 1건 / u3: 유효 6건 (닫은집 포함 7건) / u4: 오늘 남긴 1건
create temp table rv as
with ins as (
  insert into public.reviews (user_id, restaurant_id, taste_score, dwell_ms, is_valid, is_hidden, created_at, updated_at)
  select u::uuid, (select id from public.restaurants where name = p), s, 4000, v, h, c, c
  from (values
    ('eeeeeeee-0000-0000-0000-000000000001', '만두1', 2, true, false, timestamptz '2026-12-01 12:00+09'),
    ('eeeeeeee-0000-0000-0000-000000000001', '만두2', 4, true, false, timestamptz '2026-12-07 23:00+09'),
    ('eeeeeeee-0000-0000-0000-000000000001', '국밥1', 2, true, false, timestamptz '2026-12-08 00:30+09'),
    ('eeeeeeee-0000-0000-0000-000000000001', '라멘1', 5, true, false, timestamptz '2026-12-15 12:00+09'),
    ('eeeeeeee-0000-0000-0000-000000000001', '파스타1', 0, false, false, timestamptz '2026-12-16 12:00+09'),
    ('eeeeeeee-0000-0000-0000-000000000001', '국밥2', 3, true, true, timestamptz '2026-12-16 12:00+09'),
    ('eeeeeeee-0000-0000-0000-000000000002', '만두1', 3, true, false, timestamptz '2026-12-10 12:00+09'),
    ('eeeeeeee-0000-0000-0000-000000000002', '만두2', 3, true, false, timestamptz '2026-12-09 12:00+09'),
    ('eeeeeeee-0000-0000-0000-000000000002', '만두3', 1, true, false, timestamptz '2026-12-09 12:00+09'),
    ('eeeeeeee-0000-0000-0000-000000000002', '국밥1', 1, true, false, timestamptz '2026-12-09 12:00+09'),
    ('eeeeeeee-0000-0000-0000-000000000002', '라멘1', 1, true, false, timestamptz '2026-12-09 12:00+09'),
    ('eeeeeeee-0000-0000-0000-000000000002', '새집2', 4, true, false, timestamptz '2026-12-09 12:00+09'),
    ('eeeeeeee-0000-0000-0000-000000000002', '파스타1', 2, false, false, timestamptz '2026-12-09 12:00+09'),
    ('eeeeeeee-0000-0000-0000-000000000002', '국밥2', 0, true, true, timestamptz '2026-12-09 12:00+09'),
    ('eeeeeeee-0000-0000-0000-000000000003', '만두1', 1, true, false, timestamptz '2026-12-09 12:00+09'),
    ('eeeeeeee-0000-0000-0000-000000000003', '라멘1', 4, true, false, timestamptz '2026-12-09 12:00+09'),
    ('eeeeeeee-0000-0000-0000-000000000003', '만두3', 2, true, false, timestamptz '2026-12-09 12:00+09'),
    ('eeeeeeee-0000-0000-0000-000000000003', '국밥1', 3, true, false, timestamptz '2026-12-09 12:00+09'),
    ('eeeeeeee-0000-0000-0000-000000000003', '파스타1', 2, true, false, timestamptz '2026-12-09 12:00+09'),
    ('eeeeeeee-0000-0000-0000-000000000003', '새집1', 4, true, false, timestamptz '2026-12-09 12:00+09'),
    ('eeeeeeee-0000-0000-0000-000000000003', '닫은집', 5, true, false, timestamptz '2026-12-09 12:00+09'),
    ('eeeeeeee-0000-0000-0000-000000000004', '파스타1', 4, true, false, now())
  ) as t (u, p, s, v, h, c)
  returning id, user_id, restaurant_id
)
select ins.id, ins.user_id, r.name as place from ins join public.restaurants r on r.id = ins.restaurant_id;
grant select on rv to public;

create function pg_temp.rid(p_user text, p_place text) returns bigint language sql as $$
  select id from rv where user_id = p_user::uuid and place = p_place
$$;

-- 태그: u1은 간이 센 편 3번, 간이 약한 편 2번, 든든함 1번 / u2는 간이 센 편, 친절함 / u3는 u1과 같은 세 개
insert into public.review_tags (review_id, tag_id)
select pg_temp.rid(u, p), (select id from public.tags where label = l and category_id is null)
from (values
  ('eeeeeeee-0000-0000-0000-000000000001', '만두1', '간이 센 편'), ('eeeeeeee-0000-0000-0000-000000000001', '만두1', '간이 약한 편'),
  ('eeeeeeee-0000-0000-0000-000000000001', '만두2', '간이 센 편'), ('eeeeeeee-0000-0000-0000-000000000001', '국밥1', '든든함'),
  ('eeeeeeee-0000-0000-0000-000000000001', '라멘1', '간이 센 편'), ('eeeeeeee-0000-0000-0000-000000000001', '라멘1', '간이 약한 편'),
  ('eeeeeeee-0000-0000-0000-000000000002', '만두1', '간이 센 편'), ('eeeeeeee-0000-0000-0000-000000000002', '만두2', '친절함'),
  ('eeeeeeee-0000-0000-0000-000000000003', '만두1', '간이 센 편'), ('eeeeeeee-0000-0000-0000-000000000003', '만두1', '간이 약한 편'),
  ('eeeeeeee-0000-0000-0000-000000000003', '만두1', '든든함')
) as t (u, p, l);

-- ── 등급 숫자 ──
select is(
  (select array[reviews, weeks, categories, price_bands, score_values] from public.tier_stats(array['eeeeeeee-0000-0000-0000-000000000001']::uuid[], 30)),
  array[4, 3, 2, 3, 3],
  '유효 평가만 센다: 4건, 한국 시간 월요일 기준 3주, 대분류 2개, 가격대 3개, 점수 칸 3개'
);
select is(
  (select array[max_score_ratio, five_ratio] from public.tier_stats(array['eeeeeeee-0000-0000-0000-000000000001']::uuid[], 30)),
  array[0.5, 0.25]::numeric[],
  '가장 많이 쓴 점수 비율과 5점 비율'
);

-- u1의 짝 비교 답 5개: 일치, 불일치, 같은 점수(뺌), 건너뜀(뺌), 일치
insert into public.pair_comparisons (user_id, review_a_id, review_b_id, score_a_snapshot, score_b_snapshot, winner, answered_at)
select 'eeeeeeee-0000-0000-0000-000000000001', pg_temp.rid('eeeeeeee-0000-0000-0000-000000000001', a),
  pg_temp.rid('eeeeeeee-0000-0000-0000-000000000001', b), sa, sb, w, timestamptz '2026-12-20 12:00+09' + make_interval(mins => m)
from (values
  ('만두1', '만두2', 4, 2, 'a', 1), ('만두1', '국밥1', 4, 2, 'b', 2), ('만두1', '라멘1', 2, 2, 'a', 3),
  ('만두2', '국밥1', 4, 2, null, 4), ('만두2', '라멘1', 2, 5, 'b', 5)
) as t (a, b, sa, sb, w, m);

select is(
  (select array[pair_count, round(pair_consistency, 3)] from public.tier_stats(array['eeeeeeee-0000-0000-0000-000000000001']::uuid[], 30)),
  array[3, 0.667]::numeric[],
  '짝 비교 일치율은 같은 점수와 건너뛴 답을 빼고 센다 (3번 중 2번)'
);
select is(
  (select array[pair_count, pair_consistency] from public.tier_stats(array['eeeeeeee-0000-0000-0000-000000000001']::uuid[], 2)),
  array[2, 0.5]::numeric[],
  '짝 비교는 최근 판정 대상만 본다'
);
select is(
  (select format('%s/%s/%s', reviews, pair_count, coalesce(pair_consistency::text, 'null'))
   from public.tier_stats(array['eeeeeeee-0000-0000-0000-000000000004']::uuid[], 30)),
  '1/0/null',
  '짝 비교가 없으면 일치율은 null'
);

-- ── 짝 비교 질문 (u2: 방금 만두1 3점. 상대 후보: 만두3 1점, 만두2 3점, 국밥1 1점. 라멘·새집은 대분류가 달라 안 됨, 국밥2는 숨김) ──
select is(
  (select b_name from public.ask_pair('eeeeeeee-0000-0000-0000-000000000002', pg_temp.rid('eeeeeeee-0000-0000-0000-000000000002', '만두1'))),
  '만두3', '같은 소분류이고 점수가 다른 평가를 먼저 묻는다'
);
select is(
  (select b_name from public.ask_pair('eeeeeeee-0000-0000-0000-000000000002', pg_temp.rid('eeeeeeee-0000-0000-0000-000000000002', '만두1'))),
  '만두2', '같은 짝은 다시 묻지 않고, 같은 소분류를 점수보다 먼저 본다'
);
select is(
  (select b_name from public.ask_pair('eeeeeeee-0000-0000-0000-000000000002', pg_temp.rid('eeeeeeee-0000-0000-0000-000000000002', '만두1'))),
  '국밥1', '같은 소분류가 없으면 같은 대분류에서 고른다'
);
select is(
  (select count(*)::int from public.ask_pair('eeeeeeee-0000-0000-0000-000000000002', pg_temp.rid('eeeeeeee-0000-0000-0000-000000000002', '만두1'))),
  0, '상대가 더 없으면 묻지 않는다 (숨긴 평가와 다른 대분류는 상대가 아니다)'
);
select is(
  (select b_name from public.ask_pair('eeeeeeee-0000-0000-0000-000000000002', pg_temp.rid('eeeeeeee-0000-0000-0000-000000000002', '만두3'))),
  '만두2', '순서를 바꾼 같은 짝(만두3-만두1)도 다시 묻지 않는다'
);
select is(
  (select count(*)::int from public.ask_pair('eeeeeeee-0000-0000-0000-000000000001', pg_temp.rid('eeeeeeee-0000-0000-0000-000000000002', '만두2'))),
  0, '남의 평가로는 묻지 않는다'
);
select is(
  (select count(*)::int from public.ask_pair('eeeeeeee-0000-0000-0000-000000000002', pg_temp.rid('eeeeeeee-0000-0000-0000-000000000002', '파스타1'))),
  0, '무효 평가를 저장한 뒤에는 묻지 않는다'
);
select is(
  (select count(*)::int from public.pair_comparisons
   where user_id = 'eeeeeeee-0000-0000-0000-000000000002' and answered_at is null and winner is null and score_a_snapshot is null),
  4, '물은 짝은 답 없이 남는다'
);

-- ── 짝 비교 답 ──
create temp table q as
select id, review_b_id from public.pair_comparisons where user_id = 'eeeeeeee-0000-0000-0000-000000000002';
grant select on q to public;
create function pg_temp.pair_to(p_place text) returns bigint language sql as $$
  select q.id from q where q.review_b_id = pg_temp.rid('eeeeeeee-0000-0000-0000-000000000002', p_place)
    and exists (select 1 from public.pair_comparisons p where p.id = q.id
                and p.review_a_id = pg_temp.rid('eeeeeeee-0000-0000-0000-000000000002', '만두1'))
$$;

select is(public.answer_pair('eeeeeeee-0000-0000-0000-000000000001', pg_temp.pair_to('만두3'), 'b'), false, '남이 받은 질문에는 답할 수 없다');
select throws_ok(
  format($$ select public.answer_pair('eeeeeeee-0000-0000-0000-000000000002', %s, 'c') $$, pg_temp.pair_to('만두3')),
  '22023', null, 'a·b·건너뛰기 말고는 답이 아니다'
);
select is(public.answer_pair('eeeeeeee-0000-0000-0000-000000000002', pg_temp.pair_to('만두3'), 'b'), true, '받은 질문에 답한다');
select is(
  (select format('%s %s:%s', winner, score_a_snapshot, score_b_snapshot) from public.pair_comparisons where id = pg_temp.pair_to('만두3')),
  'b 3:1', '답한 시점의 두 점수를 함께 남긴다'
);
select is(public.answer_pair('eeeeeeee-0000-0000-0000-000000000002', pg_temp.pair_to('만두3'), 'a'), false, '한 질문에 두 번 답할 수 없다');
select is(public.answer_pair('eeeeeeee-0000-0000-0000-000000000002', pg_temp.pair_to('만두2'), null), true, '건너뛸 수 있다');
select ok(
  (select winner is null and answered_at is not null and score_b_snapshot = 3 from public.pair_comparisons where id = pg_temp.pair_to('만두2')),
  '건너뛰기도 답으로 남는다 (판정에서는 뺀다)'
);

-- ── 등급 바꾸기 ──
select is(public.set_user_tier('eeeeeeee-0000-0000-0000-000000000001', 1::smallint, 2::smallint, 'promote'), true, '지금 등급이 맞으면 바꾼다');
select is(
  (select format('%s %s>%s:%s', u.tier, h.from_tier, h.to_tier, h.reason)
   from public.users u join public.tier_history h on h.user_id = u.id where u.id = 'eeeeeeee-0000-0000-0000-000000000001'),
  '2 1>2:promote', '바꾸면 기록이 한 줄 남는다'
);
select is(public.set_user_tier('eeeeeeee-0000-0000-0000-000000000001', 1::smallint, 2::smallint, 'promote'), false,
  '지금 등급이 다르면 (이미 바뀌었으면) 바꾸지 않는다');
select throws_ok(
  $$ select public.set_user_tier('eeeeeeee-0000-0000-0000-000000000001', 2::smallint, 3::smallint, 'bogus') $$,
  '23514', null, '정해진 이유가 아니면 실패한다'
);
select is(
  (select format('%s/%s', u.tier, (select count(*) from public.tier_history h where h.user_id = u.id))
   from public.users u where u.id = 'eeeeeeee-0000-0000-0000-000000000001'),
  '2/1', '실패하면 등급도 기록도 그대로다'
);

-- ── 가게 화면 열기 ──
select public.record_view((select id from public.restaurants where name = '만두1'), null);
select public.record_view((select id from public.restaurants where name = '만두1'), 'eeeeeeee-0000-0000-0000-000000000004');
select is(
  (select view_count from public.restaurant_views where restaurant_id = (select id from public.restaurants where name = '만두1')),
  2, '연 횟수를 한국 날짜별로 센다'
);
select public.record_view((select id from public.restaurants where name = '만두1'), 'eeeeeeee-0000-0000-0000-000000000001');
select is(
  (select view_count from public.restaurant_views where restaurant_id = (select id from public.restaurants where name = '만두1')),
  2, '그 가게를 평가한 사람이 연 것은 세지 않는다'
);
select public.record_view((select id from public.restaurants where name = '숨긴집'), null);
select public.record_view(999999999, null);
select is((select count(*)::int from public.restaurant_views), 1, '숨긴 가게와 없는 가게는 세지 않는다');

-- ── 내 평가 영향 ──
-- 평가한 다음 날부터 센다: u4 파스타1, u1 만두1을 어제 남긴 것으로 옮긴다
update public.reviews set created_at = created_at - interval '1 day'
where (user_id = 'eeeeeeee-0000-0000-0000-000000000004' and restaurant_id = (select id from public.restaurants where name = '파스타1'))
   or (user_id = 'eeeeeeee-0000-0000-0000-000000000001' and restaurant_id = (select id from public.restaurants where name = '만두1'));
insert into public.restaurant_views (restaurant_id, view_date, view_count) values
  ((select id from public.restaurants where name = '파스타1'), (now() at time zone 'Asia/Seoul')::date, 5),
  ((select id from public.restaurants where name = '파스타1'), (now() at time zone 'Asia/Seoul')::date - 1, 7),
  ((select id from public.restaurants where name = '만두2'), (now() at time zone 'Asia/Seoul')::date - 10, 9);
select is(
  (select array_agg(name || ':' || views) from public.my_impact('eeeeeeee-0000-0000-0000-000000000004', 7)),
  array['파스타1:5'], '내가 평가한 다음 날부터만 센다 (평가한 날 연 것은 내가 연 것일 수 있다)'
);
select is(
  (select array_agg(name || ':' || views) from public.my_impact('eeeeeeee-0000-0000-0000-000000000001', 7)),
  array['만두1:2'], '최근 7일만, 무효로 남긴 가게(파스타1)는 빼고 센다'
);

-- ── 짠 정도 (u1): 만두1 2−avg(3,1)=0, 만두2 4−3=1, 국밥1 2−avg(1,3)=0, 라멘1 5−avg(1,4)=2.5 ──
select is(
  (select format('%s/%s', saltiness, places) from public.taste_saltiness('eeeeeeee-0000-0000-0000-000000000001') where top_category_id is null),
  '0.88/4', '전체 짠 정도는 가게마다 (내 점수 − 다른 사람 평균)의 평균'
);
select is(
  (select array_agg(category_name || ':' || saltiness order by category_name)
   from public.taste_saltiness('eeeeeeee-0000-0000-0000-000000000001') where top_category_id is not null),
  array['일식:2.50', '한식:0.33'], '대분류별 짠 정도'
);

-- ── 입맛 비슷한 평가자 (u1 기준, 5건 이상인 u2·u3만) ──
-- u3: 태그 3/3 같음, 짠 정도 0 (u1 0.875) → 0.5×1 + 0.5×(1−0.875/2) = 0.781
-- u2: 태그 1/4 같음, 짠 정도 −1.1 → 0.5×0.25 + 0.5×(1−1.975/2) = 0.131
select is(
  (select array_agg(nickname || ':' || similarity order by similarity desc)
   from public.taste_matches('eeeeeeee-0000-0000-0000-000000000001', 5, 3, 5)),
  array[(select nickname from public.users where id = 'eeeeeeee-0000-0000-0000-000000000003') || ':0.781',
        (select nickname from public.users where id = 'eeeeeeee-0000-0000-0000-000000000002') || ':0.131'],
  '태그와 짠 정도가 비슷한 순서. 평가가 적은 u4와 나는 빠진다'
);
select is(
  (select array_agg(name order by name)
   from public.taste_match_places('eeeeeeee-0000-0000-0000-000000000001',
     array['eeeeeeee-0000-0000-0000-000000000003', 'eeeeeeee-0000-0000-0000-000000000002']::uuid[], 4, 5)),
  array['새집1', '새집2'], '비슷한 사람이 4점 이상 준 가게 중 내가 안 간 곳 (라멘1은 내가 갔고, 닫은집은 문을 닫음)'
);

-- ── 권한: 브라우저(손님·로그인)는 표도 함수도 못 쓴다 ──
set local role authenticated;
select throws_ok($$ select * from public.tier_stats(null, 30) $$, '42501', null, '로그인한 사람도 등급 숫자 함수를 못 부른다');
select throws_ok($$ select id from public.pair_comparisons $$, '42501', null, '짝 비교 표를 못 읽는다');
select throws_ok(
  $$ select public.set_user_tier('eeeeeeee-0000-0000-0000-000000000001', 2::smallint, 3::smallint, 'admin') $$,
  '42501', null, '스스로 등급을 바꿀 수 없다'
);
reset role;
set local role anon;
select throws_ok($$ select public.record_view(1, null) $$, '42501', null, '손님이 조회수를 직접 올릴 수 없다');
select throws_ok($$ select restaurant_id from public.restaurant_views $$, '42501', null, '조회수 표를 못 읽는다');
reset role;

select * from finish();
rollback;
