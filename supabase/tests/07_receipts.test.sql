-- 영수증 인증: 평가 표시 맞추기, 같은 영수증 두 번 막기, 누가 무엇을 읽는지.
begin;
select plan(20);

truncate public.restaurants, public.reviews, public.review_tags, public.restaurant_scores,
  public.score_priors, public.reports cascade;

insert into auth.users (id, email) values
  ('cccccccc-0000-0000-0000-000000000001', 'owner@test.local'),
  ('cccccccc-0000-0000-0000-000000000002', 'other@test.local');

insert into public.restaurants (name, address, district, region, category_id, price_band)
select '영수증집', '서울 마포구 망원동 1', '마포구', '망원동', id, 2 from public.categories where name = '만두';
create temp table ids as
select
  public.save_review('cccccccc-0000-0000-0000-000000000001', (select id from public.restaurants where name = '영수증집'),
    3::smallint, null, null, null, 4000, true, '{}', 10) as mine,
  public.save_review('cccccccc-0000-0000-0000-000000000002', (select id from public.restaurants where name = '영수증집'),
    2::smallint, null, null, null, 4000, true, '{}', 10) as theirs;
grant select on ids to public;

insert into public.receipts (review_id, user_id, image_path, image_sha256, dedupe_key)
values ((select mine from ids), 'cccccccc-0000-0000-0000-000000000001', 'cccccccc/1.jpg', repeat('a', 64), '2026-12-15|11112222');
select is((select receipt_verified from public.reviews where id = (select mine from ids)), false, '확인 중인 영수증은 표시하지 않는다');

update public.receipts set status = 'verified', decided_by = 'auto', decided_at = now(), image_path = null
where review_id = (select mine from ids);
select is((select receipt_verified from public.reviews where id = (select mine from ids)), true, '인증되면 평가에 표시된다');

select throws_ok(
  $$ insert into public.receipts (review_id, user_id, image_sha256) values ((select theirs from ids), 'cccccccc-0000-0000-0000-000000000002', repeat('a', 64)) $$,
  '23505', null, '같은 사진은 다른 평가에 쓸 수 없다');
select throws_ok(
  $$ insert into public.receipts (review_id, user_id, image_sha256, dedupe_key) values ((select theirs from ids), 'cccccccc-0000-0000-0000-000000000002', repeat('b', 64), '2026-12-15|11112222') $$,
  '23505', null, '같은 영수증(날짜+승인번호)은 다른 평가에 쓸 수 없다');
select lives_ok(
  $$ insert into public.receipts (review_id, user_id, image_sha256, dedupe_key, status, decided_by, decided_at, reject_reason)
     values ((select theirs from ids), 'cccccccc-0000-0000-0000-000000000002', repeat('b', 64), '2026-12-15|11112222', 'rejected', 'auto', now(), '이미 쓴 영수증') $$,
  '거절된 영수증은 같은 승인번호여도 기록으로 남길 수 있다');
select throws_ok(
  $$ update public.receipts set status = 'verified' where review_id = (select theirs from ids) $$,
  '23505', null, '거절된 중복 영수증을 인증으로 바꿀 수 없다');
select throws_ok(
  $$ update public.receipts set status = 'pending' where review_id = (select mine from ids) $$,
  '23514', null, '결정 시각과 상태는 함께 움직인다');

select throws_ok(
  $$ insert into public.receipts (review_id, user_id, image_sha256) values ((select mine from ids), 'cccccccc-0000-0000-0000-000000000001', repeat('d', 64)) $$,
  '23505', null, '인증된 평가에 영수증을 또 올릴 수 없다');
select lives_ok(
  $$ insert into public.receipts (review_id, user_id, image_sha256) values ((select theirs from ids), 'cccccccc-0000-0000-0000-000000000002', repeat('e', 64)) $$,
  '거절된 뒤에는 다시 올릴 수 있다 (거절 기록은 남는다)');

-- 평가를 고쳐도 인증은 그대로 (같은 평가 id를 쓴다)
select public.save_review('cccccccc-0000-0000-0000-000000000001', (select id from public.restaurants where name = '영수증집'),
  4::smallint, null, null, null, 4000, true, '{}', 10);
select is((select receipt_verified from public.reviews where id = (select mine from ids)), true, '평가를 고쳐도 인증 표시는 남는다');

-- 로그인한 사람은 자기 영수증 상태만 읽는다
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"cccccccc-0000-0000-0000-000000000001","role":"authenticated"}', true);
select is((select count(*)::int from public.receipts), 1, '내 영수증만 보인다');
select is((select status from public.receipts), 'verified', '내 영수증 상태를 읽는다');
select throws_ok($$ select image_path from public.receipts $$, '42501', null, '사진 경로는 못 읽는다');
select throws_ok(
  $$ insert into public.receipts (review_id, user_id, image_sha256) values ((select mine from ids), 'cccccccc-0000-0000-0000-000000000001', repeat('c', 64)) $$,
  '42501', null, '브라우저에서 영수증을 쓸 수 없다');
select throws_ok(
  $$ update public.reviews set receipt_verified = true where id = (select theirs from ids) $$,
  '42501', null, '브라우저에서 인증 표시를 바꿀 수 없다');
reset role;

set local role anon;
select throws_ok($$ select id from public.receipts $$, '42501', null, '손님은 영수증 표를 못 읽는다');
select is((select receipt_verified from public.reviews where id = (select mine from ids)), true, '손님도 인증 표시는 본다');
reset role;

select is((select public from storage.buckets where id = 'receipts'), false, '영수증 사진 저장소는 비공개');

-- 영수증 행이 지워지면 표시도 내린다 (평가를 지우면 영수증 행도 같이 지워진다)
delete from public.receipts where review_id = (select mine from ids);
select is((select receipt_verified from public.reviews where id = (select mine from ids)), false, '영수증을 지우면 표시도 내린다');

select is(public.delete_user_reviews('cccccccc-0000-0000-0000-000000000002', 10), 1, '영수증이 붙은 평가도 지울 수 있다 (영수증 행은 같이 지워진다)');

select * from finish();
rollback;
