-- 점수 계산과 쓰기 함수 (SPEC §4, §6, §11)
-- 튜닝 숫자(BAYES_C 등)는 여기 두지 않는다. 서버가 src/config/rating.ts의 값을 인자로 넘긴다.
-- 아래 함수는 서버(service_role)만 부를 수 있다. 맨 아래 revoke/grant 참고.

-- 베이지안 평균의 m: 분류 평균 → 전체 평균 → (밤 계산 전이면) 지금의 전체 평균
create function private.prior_mean(p_category_id bigint)
returns numeric
language sql
stable
set search_path = ''
as $$
  select coalesce(
    (select mean from public.score_priors where category_id = p_category_id),
    (select mean from public.score_priors where category_id is null),
    (select avg(taste_score) from public.reviews where is_valid)
  )
$$;

-- 가게 한 곳의 점수 한 줄을 다시 계산한다.
-- S = (C × m + 유효 리뷰 점수 합) / (C + 유효 리뷰 수)
-- 숨긴 평가도 유효하면 점수에 남는다 (SPEC §11: 평가는 내려도 점수는 손대지 않는다).
create function public.recompute_restaurant_score(p_restaurant_id bigint, p_bayes_c numeric)
returns void
language plpgsql
set search_path = ''
as $$
declare
  v_category_id bigint;
  v_n int;
  v_sum int;
  v_d int[];
  v_revisit numeric;
  v_m numeric;
begin
  if p_bayes_c is null or p_bayes_c < 0 then
    raise exception 'BAYES_C는 0 이상이어야 합니다' using errcode = '22023';
  end if;

  -- 같은 가게를 동시에 계산하지 않게 잠근다 (리뷰 insert의 FK 잠금과 부딪히지 않는 단계)
  select category_id into v_category_id
  from public.restaurants where id = p_restaurant_id
  for no key update;
  if not found then
    return;
  end if;

  select
    count(*),
    coalesce(sum(taste_score), 0),
    array[
      count(*) filter (where taste_score = 0),
      count(*) filter (where taste_score = 1),
      count(*) filter (where taste_score = 2),
      count(*) filter (where taste_score = 3),
      count(*) filter (where taste_score = 4),
      count(*) filter (where taste_score = 5)
    ],
    avg(case when revisit_intent then 1 else 0 end) filter (where revisit_intent is not null)
  into v_n, v_sum, v_d, v_revisit
  from public.reviews
  where restaurant_id = p_restaurant_id and is_valid;

  v_m := private.prior_mean(v_category_id);

  insert into public.restaurant_scores as s (
    restaurant_id, review_count, raw_mean, bayesian_score,
    dist_0, dist_1, dist_2, dist_3, dist_4, dist_5, revisit_rate, updated_at
  ) values (
    p_restaurant_id,
    v_n,
    case when v_n > 0 then v_sum::numeric / v_n end,
    case when v_n > 0 then (p_bayes_c * v_m + v_sum) / (p_bayes_c + v_n) end,
    v_d[1], v_d[2], v_d[3], v_d[4], v_d[5], v_d[6],
    v_revisit,
    now()
  )
  on conflict (restaurant_id) do update set
    review_count = excluded.review_count,
    raw_mean = excluded.raw_mean,
    bayesian_score = excluded.bayesian_score,
    dist_0 = excluded.dist_0,
    dist_1 = excluded.dist_1,
    dist_2 = excluded.dist_2,
    dist_3 = excluded.dist_3,
    dist_4 = excluded.dist_4,
    dist_5 = excluded.dist_5,
    revisit_rate = excluded.revisit_rate,
    updated_at = excluded.updated_at;
end;
$$;

create function private.refresh_valid_review_count(p_user_id uuid)
returns void
language sql
set search_path = ''
as $$
  update public.users
  set valid_review_count = (
    select count(*) from public.reviews where user_id = p_user_id and is_valid
  )
  where id = p_user_id;
$$;

-- 평가 저장 (새로 쓰기 또는 고치기). 유효 판정(p_is_valid)은 서버가 설정값으로 계산해서 넘긴다.
-- 리뷰, 태그, 사용자 유효 리뷰 수, 가게 점수를 한 트랜잭션에서 바꾼다.
create function public.save_review(
  p_user_id uuid,
  p_restaurant_id bigint,
  p_taste_score smallint,
  p_value_score smallint,
  p_revisit_intent boolean,
  p_comment text,
  p_dwell_ms int,
  p_is_valid boolean,
  p_tag_ids bigint[],
  p_bayes_c numeric
)
returns bigint
language plpgsql
set search_path = ''
as $$
declare
  v_category_id bigint;
  v_parent_id bigint;
  v_review_id bigint;
begin
  select r.category_id, c.parent_id into v_category_id, v_parent_id
  from public.restaurants r
  join public.categories c on c.id = r.category_id
  where r.id = p_restaurant_id and not r.is_hidden and r.merged_into is null
  for no key update of r;
  if not found then
    raise exception '평가할 수 없는 가게입니다' using errcode = 'P0002';
  end if;

  if exists (
    select 1 from unnest(coalesce(p_tag_ids, '{}')) as t (id)
    where not exists (
      select 1 from public.tags g
      where g.id = t.id
        and (g.category_id is null or g.category_id = v_category_id or g.category_id = v_parent_id)
    )
  ) then
    raise exception '이 가게에 쓸 수 없는 태그입니다' using errcode = '22023';
  end if;

  insert into public.reviews (
    user_id, restaurant_id, taste_score, value_score, revisit_intent, comment, dwell_ms, is_valid
  ) values (
    p_user_id, p_restaurant_id, p_taste_score, p_value_score, p_revisit_intent,
    nullif(btrim(p_comment), ''), p_dwell_ms, p_is_valid
  )
  on conflict (user_id, restaurant_id) do update set
    taste_score = excluded.taste_score,
    value_score = excluded.value_score,
    revisit_intent = excluded.revisit_intent,
    comment = excluded.comment,
    dwell_ms = excluded.dwell_ms,
    is_valid = excluded.is_valid,
    updated_at = now()
  returning id into v_review_id;

  delete from public.review_tags where review_id = v_review_id;
  insert into public.review_tags (review_id, tag_id)
  select distinct v_review_id, t.id from unnest(coalesce(p_tag_ids, '{}')) as t (id);

  perform private.refresh_valid_review_count(p_user_id);
  perform public.recompute_restaurant_score(p_restaurant_id, p_bayes_c);
  return v_review_id;
end;
$$;

-- 매일 밤: 분류 평균 m을 다시 계산하고 모든 가게 점수를 새 m으로 다시 계산한다.
create function public.refresh_score_priors(p_bayes_c numeric)
returns int
language plpgsql
set search_path = ''
as $$
declare
  v_id bigint;
  v_count int := 0;
begin
  delete from public.score_priors where true;

  insert into public.score_priors (category_id, mean, review_count)
  select r.category_id, avg(v.taste_score), count(*)
  from public.reviews v
  join public.restaurants r on r.id = v.restaurant_id
  where v.is_valid
  group by r.category_id;

  insert into public.score_priors (category_id, mean, review_count)
  select null, avg(taste_score), count(*)
  from public.reviews
  where is_valid
  having count(*) > 0;

  for v_id in select id from public.restaurants order by id loop
    perform public.recompute_restaurant_score(v_id, p_bayes_c);
    v_count := v_count + 1;
  end loop;
  return v_count;
end;
$$;

-- 중복 가게 합치기: p_source의 평가를 p_target으로 옮긴다.
-- 같은 사람이 두 가게 모두 평가했으면 더 최근에 고친 평가 하나만 남긴다.
-- p_source는 지우지 않고 merged_into로 남겨 옛 주소(카톡 공유 링크)가 새 가게로 넘어가게 한다.
create function public.merge_restaurants(p_source bigint, p_target bigint, p_bayes_c numeric)
returns void
language plpgsql
set search_path = ''
as $$
declare
  v_users uuid[];
begin
  if p_source = p_target then
    raise exception '같은 가게끼리는 합칠 수 없습니다' using errcode = '22023';
  end if;

  perform 1 from public.restaurants where id in (p_source, p_target) order by id for no key update;

  if not exists (select 1 from public.restaurants where id = p_source and merged_into is null) then
    raise exception '합칠 가게(원본)가 없거나 이미 합쳐졌습니다' using errcode = 'P0002';
  end if;
  if not exists (
    select 1 from public.restaurants where id = p_target and merged_into is null and not is_hidden
  ) then
    raise exception '남길 가게가 없거나 숨겨졌거나 이미 합쳐졌습니다' using errcode = 'P0002';
  end if;

  select coalesce(array_agg(distinct user_id), '{}') into v_users
  from public.reviews where restaurant_id in (p_source, p_target);

  -- 두 가게를 모두 평가한 사람: 더 오래된 쪽을 지운다 (같으면 남길 가게 쪽을 남긴다)
  delete from public.reviews s
  using public.reviews t
  where s.restaurant_id = p_source and t.restaurant_id = p_target
    and s.user_id = t.user_id and s.updated_at <= t.updated_at;

  delete from public.reviews t
  using public.reviews s
  where t.restaurant_id = p_target and s.restaurant_id = p_source
    and s.user_id = t.user_id and t.updated_at < s.updated_at;

  update public.reviews set restaurant_id = p_target where restaurant_id = p_source;

  update public.restaurants set merged_into = p_target where merged_into = p_source;
  update public.restaurants set merged_into = p_target where id = p_source;

  perform private.refresh_valid_review_count(u) from unnest(v_users) as u;
  perform public.recompute_restaurant_score(p_target, p_bayes_c);
  perform public.recompute_restaurant_score(p_source, p_bayes_c);
end;
$$;

-- 가게 상세의 태그 집계 (유효 리뷰만). is_valid는 공개 열이 아니라서 함수로 센다.
create function public.restaurant_tag_counts(p_restaurant_id bigint)
returns table (tag_id bigint, label text, axis text, polarity text, count bigint)
language sql
stable
security definer
set search_path = ''
as $$
  select g.id, g.label, g.axis, g.polarity, count(*)
  from public.review_tags rt
  join public.reviews v on v.id = rt.review_id
  join public.tags g on g.id = rt.tag_id
  where v.restaurant_id = p_restaurant_id and v.is_valid
  group by g.id, g.label, g.axis, g.polarity, g.sort_order
  order by count(*) desc, g.sort_order, g.id
$$;

-- 로그인한 사람이 운영자인지
create function public.am_i_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from private.admins where user_id = (select auth.uid()))
$$;

-- ── 실행 권한 ───────────────────────────────────────────────────────────
-- Supabase는 public 함수를 기본으로 모두에게 열어 둔다. 쓰기 함수는 서버만 부르게 닫는다.
revoke execute on function public.recompute_restaurant_score(bigint, numeric) from public, anon, authenticated;
revoke execute on function public.save_review(uuid, bigint, smallint, smallint, boolean, text, int, boolean, bigint[], numeric) from public, anon, authenticated;
revoke execute on function public.refresh_score_priors(numeric) from public, anon, authenticated;
revoke execute on function public.merge_restaurants(bigint, bigint, numeric) from public, anon, authenticated;
grant execute on function public.recompute_restaurant_score(bigint, numeric) to service_role;
grant execute on function public.save_review(uuid, bigint, smallint, smallint, boolean, text, int, boolean, bigint[], numeric) to service_role;
grant execute on function public.refresh_score_priors(numeric) to service_role;
grant execute on function public.merge_restaurants(bigint, bigint, numeric) to service_role;

revoke execute on function public.restaurant_tag_counts(bigint) from public;
grant execute on function public.restaurant_tag_counts(bigint) to anon, authenticated, service_role;
revoke execute on function public.am_i_admin() from public, anon;
grant execute on function public.am_i_admin() to authenticated, service_role;

revoke execute on all functions in schema private from public, anon, authenticated;
grant usage on schema private to service_role;
grant execute on all functions in schema private to service_role;
