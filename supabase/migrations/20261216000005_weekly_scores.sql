-- 가게 점수는 매주 목요일 02:00 (한국 시간)에 한꺼번에 계산한다 (2026-12-16, 사용자 요청).
-- 평가 글은 바로 보이고, 점수·분포·유효 평가 수(restaurant_scores)는 그때 바뀐다.
-- 계산은 /api/cron/weekly가 refresh_score_priors로 한다. 운영자 화면의 "점수 다시 계산"과 가게 합치기는 바로 계산한다.

-- ── 평가 저장: 가게 점수를 바로 다시 계산하지 않는다 ──
-- p_bayes_c는 이제 쓰지 않는다. 앱이 그대로 부를 수 있게 인자는 남긴다.
create or replace function public.save_review(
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
  v_status text;
  v_review_id bigint;
begin
  select r.category_id, c.parent_id, r.business_status into v_category_id, v_parent_id, v_status
  from public.restaurants r
  join public.categories c on c.id = r.category_id
  where r.id = p_restaurant_id and not r.is_hidden and r.merged_into is null
  for no key update of r;
  if not found then
    raise exception '평가할 수 없는 가게입니다' using errcode = 'P0002';
  end if;
  if v_status = 'closed' then
    raise exception '폐업한 가게에는 평가를 남길 수 없습니다' using errcode = '55000';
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
  return v_review_id;
end;
$$;

-- ── 계정 지우기 전 평가 지우기: 점수는 다음 주간 계산에서 빠진다 ──
create or replace function public.delete_user_reviews(p_user_id uuid, p_bayes_c numeric)
returns int
language sql
set search_path = ''
as $$
  with d as (delete from public.reviews where user_id = p_user_id returning 1)
  select count(*)::int from d
$$;
