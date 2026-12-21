-- 영수증 위조 대비 (docs/plans/2026-12-16-receipt.md "위조 대비", 2026-12-21 사용자 승인)
-- 1. 사진 지문: 올린 사진의 차이 해시(512비트, src/lib/receipt-hash.ts). 다시 저장하거나 줄이거나 글자를 조금 고친 사진도
--    지문이 몇 비트만 다르다. 사진을 지운 뒤에도 남겨, 다른 평가에 거의 같은 사진이 올라오면 알아챈다.
-- 2. 의심 표시: 바로 인증할지 정할 때와 운영자 화면에만 쓴다. 막거나 거절하지 않는다 (운영자가 사진을 보고 정한다).

alter table public.receipts add column image_dhash bit(512);

-- p_ids의 영수증마다 걸린 표시. 기준값은 src/config/rating.ts RECEIPT_FLAGS에서 넘긴다.
--   similar_image      다른 평가의 영수증 사진과 지문이 p_similar_bits비트 이하로 다르다 (거절된 것도 비교)
--   many_same_day      같은 사람이 같은 영수증 날짜에 p_same_day곳 이상 (거절된 것 빼고)
--   far_same_day       같은 사람, 같은 영수증 날짜의 두 가게가 p_far_km 넘게 떨어져 있다 (거절된 것 빼고)
--   new_account_burst  가입하고 p_new_hours시간 안에 영수증을 p_new_count장 이상 올렸고, 이것이 그중 하나다
--   date_mismatch      영수증 날짜가 평가를 마지막으로 고친 날보다 뒤이거나, 평가를 처음 쓴 날보다 p_date_gap_days일 넘게 앞이다
-- 날짜 표시는 영수증 날짜(글자 읽기 또는 운영자)가 있을 때만 건다.
-- shortcut: 지문 비교는 모든 영수증을 훑는다. 영수증이 수십만 장이 되면 지문을 나눈 색인으로 후보를 줄인다.
create function public.receipt_flags(
  p_ids bigint[],
  p_similar_bits int,
  p_same_day int,
  p_far_km double precision,
  p_new_hours int,
  p_new_count int,
  p_date_gap_days int
)
returns table (receipt_id bigint, flags text[])
language sql
stable
set search_path = ''
as $$
  select
    r.id,
    array_remove(array[
      case when r.image_dhash is not null and exists (
        select 1 from public.receipts o
        where o.review_id <> r.review_id
          and o.image_dhash is not null
          and bit_count(o.image_dhash # r.image_dhash) <= p_similar_bits
      ) then 'similar_image' end,
      case when r.visit_date is not null and (
        select count(distinct ov.restaurant_id)
        from public.receipts o
        join public.reviews ov on ov.id = o.review_id
        where o.user_id = r.user_id and o.visit_date = r.visit_date and o.status <> 'rejected'
      ) >= p_same_day then 'many_same_day' end,
      case when r.visit_date is not null and p.lat is not null and exists (
        select 1
        from public.receipts o
        join public.reviews ov on ov.id = o.review_id
        join public.restaurants op on op.id = ov.restaurant_id
        where o.user_id = r.user_id and o.visit_date = r.visit_date and o.id <> r.id and o.status <> 'rejected'
          and op.lat is not null
          -- 두 점 사이 거리(km, 하버사인)
          and 2 * 6371 * asin(sqrt(
            power(sin(radians(op.lat - p.lat) / 2), 2)
            + cos(radians(p.lat)) * cos(radians(op.lat)) * power(sin(radians(op.lng - p.lng) / 2), 2)
          )) > p_far_km
      ) then 'far_same_day' end,
      case when r.created_at < u.created_at + make_interval(hours => p_new_hours) and (
        select count(*) from public.receipts o
        where o.user_id = r.user_id and o.created_at < u.created_at + make_interval(hours => p_new_hours)
      ) >= p_new_count then 'new_account_burst' end,
      case when r.visit_date is not null and (
        r.visit_date > (v.updated_at at time zone 'Asia/Seoul')::date
        or r.visit_date < (v.created_at at time zone 'Asia/Seoul')::date - p_date_gap_days
      ) then 'date_mismatch' end
    ], null)
  from public.receipts r
  join public.reviews v on v.id = r.review_id
  join public.restaurants p on p.id = v.restaurant_id
  join public.users u on u.id = r.user_id
  where r.id = any (p_ids)
$$;

revoke execute on function public.receipt_flags(bigint[], int, int, double precision, int, int, int) from public, anon, authenticated;
grant execute on function public.receipt_flags(bigint[], int, int, double precision, int, int, int) to service_role;
