-- 영수증 위조 의심 표시 (20261221000001_receipt_flags.sql). 기준값은 앱과 같게: 지문 10비트, 같은 날 4곳, 100km, 가입 24시간 3장, 30일.
begin;
select plan(14);

truncate public.restaurants, public.reviews, public.review_tags, public.restaurant_scores,
  public.score_priors, public.reports cascade;

insert into auth.users (id, email) values
  ('dddddddd-0000-0000-0000-000000000001', 'a@test.local'),
  ('dddddddd-0000-0000-0000-000000000002', 'b@test.local'),
  ('dddddddd-0000-0000-0000-000000000003', 'new@test.local');
-- 새로 가입한 사람 표시는 3번만 받게, 나머지는 오래된 계정으로
update public.users set created_at = now() - interval '10 days' where id <> 'dddddddd-0000-0000-0000-000000000003';

-- 망원 1~4는 서로 1km 안, 부산은 300km 넘게 떨어져 있다
insert into public.restaurants (name, address, district, region, category_id, price_band, lat, lng)
select n, '서울 마포구 망원동 1', '마포구', '망원동', (select id from public.categories where name = '만두'), 2, lat, lng
from (values ('망원1', 37.556, 126.910), ('망원2', 37.557, 126.911), ('망원3', 37.558, 126.912),
             ('망원4', 37.559, 126.913), ('부산', 35.180, 129.070)) as t (n, lat, lng);

create temp table rv as
with ins as (
  insert into public.reviews (user_id, restaurant_id, taste_score, dwell_ms, is_valid, created_at, updated_at)
  select u::uuid, (select id from public.restaurants where name = p), 3, 4000, true, c, c
  from (values
    ('dddddddd-0000-0000-0000-000000000001', '망원1', timestamptz '2026-12-10 12:00+09'),
    ('dddddddd-0000-0000-0000-000000000001', '망원2', timestamptz '2026-12-10 12:00+09'),
    ('dddddddd-0000-0000-0000-000000000001', '망원3', timestamptz '2026-12-10 12:00+09'),
    ('dddddddd-0000-0000-0000-000000000001', '망원4', timestamptz '2026-12-10 12:00+09'),
    ('dddddddd-0000-0000-0000-000000000002', '망원1', timestamptz '2026-12-10 12:00+09'),
    ('dddddddd-0000-0000-0000-000000000002', '부산', timestamptz '2026-12-10 12:00+09'),
    ('dddddddd-0000-0000-0000-000000000003', '망원1', now()),
    ('dddddddd-0000-0000-0000-000000000003', '망원2', now()),
    ('dddddddd-0000-0000-0000-000000000003', '망원3', now())
  ) as t (u, p, c)
  returning id, user_id, restaurant_id
)
select ins.id, ins.user_id, r.name as place from ins join public.restaurants r on r.id = ins.restaurant_id;
grant select on rv to public;

create function pg_temp.flags_of(p_id bigint) returns text[] language sql as $$
  select flags from public.receipt_flags(array[p_id], 10, 4, 100, 24, 3, 30)
$$;
create function pg_temp.receipt(p_user text, p_place text, p_visit date, p_hash text default null, p_status text default 'pending')
returns bigint language sql as $$
  insert into public.receipts (review_id, user_id, image_sha256, visit_date, image_dhash, status, decided_by, decided_at, reject_reason)
  select id, user_id, encode(sha256(gen_random_uuid()::text::bytea), 'hex'), p_visit, p_hash::bit(512), p_status,
    case when p_status = 'pending' then null else 'admin' end, case when p_status = 'pending' then null else now() end,
    case when p_status = 'rejected' then '시험' end
  from rv where user_id = p_user::uuid and place = p_place
  returning id
$$;

-- 사진 지문: 0만 있는 지문, 앞 10비트만 다른 지문, 100번째부터 11비트 다른 지문
create temp table hashes as select
  repeat('0', 512) as zero,
  overlay(repeat('0', 512) placing repeat('1', 10) from 1) as near,
  overlay(repeat('0', 512) placing repeat('1', 11) from 100) as far;

-- 1번 사람: 망원 1~3 (12-10), 2번 사람: 망원1 (12-10)
create temp table rc as select
  pg_temp.receipt('dddddddd-0000-0000-0000-000000000001', '망원1', '2026-12-10', (select zero from hashes)) as a1,
  pg_temp.receipt('dddddddd-0000-0000-0000-000000000002', '망원1', '2026-12-10', (select near from hashes)) as b1;
select is(pg_temp.flags_of((select b1 from rc)), array['similar_image'], '10비트만 다른 사진은 거의 같은 사진으로 본다');
select is(pg_temp.flags_of((select a1 from rc)), array['similar_image'], '먼저 올린 쪽에도 표시된다');

update public.receipts set image_dhash = (select far from hashes)::bit(512) where id = (select b1 from rc);
select is(pg_temp.flags_of((select b1 from rc)), '{}'::text[], '11비트 다르면 다른 사진');

-- 같은 날 네 곳 (거절된 것은 세지 않는다)
select pg_temp.receipt('dddddddd-0000-0000-0000-000000000001', '망원2', '2026-12-10');
create temp table r4 as select pg_temp.receipt('dddddddd-0000-0000-0000-000000000001', '망원3', '2026-12-10', null, 'rejected') as id;
select is(pg_temp.flags_of((select a1 from rc)), '{}'::text[], '거절된 영수증은 같은 날 가게 수에 들지 않는다');
select pg_temp.receipt('dddddddd-0000-0000-0000-000000000001', '망원4', '2026-12-10');
update public.receipts set status = 'pending', decided_by = null, decided_at = null, reject_reason = null where id = (select id from r4);
select is(pg_temp.flags_of((select a1 from rc)), array['many_same_day'], '같은 날짜 영수증이 네 곳이면 표시');

-- 같은 날 멀리 떨어진 가게
create temp table far as select pg_temp.receipt('dddddddd-0000-0000-0000-000000000002', '부산', '2026-12-10') as id;
select is(pg_temp.flags_of((select id from far)), array['far_same_day'], '같은 날 300km 떨어진 가게는 표시');
select is(pg_temp.flags_of((select b1 from rc)), array['far_same_day'], '가까운 쪽 영수증에도 표시');
update public.receipts set visit_date = '2026-12-09' where id = (select id from far);
select is(pg_temp.flags_of((select id from far)), '{}'::text[], '다른 날이면 멀어도 괜찮다');

-- 영수증 날짜와 평가 날짜 (평가는 12-10에 쓰고 고치지 않았다)
update public.receipts set visit_date = '2026-12-11' where id = (select id from far);
select is(pg_temp.flags_of((select id from far)), array['date_mismatch'], '평가보다 뒤 날짜의 영수증은 표시');
update public.receipts set visit_date = '2026-11-09' where id = (select id from far);
select is(pg_temp.flags_of((select id from far)), array['date_mismatch'], '평가보다 30일 넘게 앞선 영수증은 표시');
update public.receipts set visit_date = '2026-11-10' where id = (select id from far);
select is(pg_temp.flags_of((select id from far)), '{}'::text[], '30일 앞까지는 괜찮다');

-- 가입하고 하루 안에 세 장
create temp table nw as select
  pg_temp.receipt('dddddddd-0000-0000-0000-000000000003', '망원1', null) as n1,
  pg_temp.receipt('dddddddd-0000-0000-0000-000000000003', '망원2', null) as n2;
select is(pg_temp.flags_of((select n1 from nw)), '{}'::text[], '가입 직후 두 장은 괜찮다');
select pg_temp.receipt('dddddddd-0000-0000-0000-000000000003', '망원3', null);
select is(pg_temp.flags_of((select n1 from nw)), array['new_account_burst'], '가입하고 하루 안에 세 장이면 표시');

set local role authenticated;
select throws_ok($$ select * from public.receipt_flags(array[1::bigint], 10, 4, 100, 24, 3, 30) $$, '42501', null, '로그인한 사람은 표시를 못 본다');
reset role;

select * from finish();
rollback;
