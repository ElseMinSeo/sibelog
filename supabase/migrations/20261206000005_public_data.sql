-- 공공데이터 가게와 지도 (SPEC §5, §7-1)
-- 가게 목록은 공공데이터포털 「전국일반음식점표준데이터」에서 가져오고, 빠진 가게만 사용자가 등록한다.
-- 가져오기는 scripts/import-public-data.ts 가 import_public_restaurants()를 불러서 한다.

alter table public.restaurants
  add column source text not null default 'user' check (source in ('user', 'public_data')),
  -- 공공데이터의 관리번호(인허가 번호). 다시 가져올 때 같은 가게를 찾는 열쇠.
  add column license_no text unique check (char_length(license_no) between 1 and 60),
  add column business_status text not null default 'open' check (business_status in ('open', 'closed')),
  -- 공공데이터에는 가격대가 없다. 사용자 등록 가게는 여전히 필수.
  alter column price_band drop not null,
  add constraint restaurants_user_price_band check (source <> 'user' or price_band is not null),
  -- 위도·경도는 WGS84. 둘 다 있거나 둘 다 없다. 한국 밖이면 좌표 변환이 틀린 것이다.
  add constraint restaurants_lat_lng check (
    (lat is null) = (lng is null)
    and (lat is null or (lat between 32.5 and 39 and lng between 124 and 132))
  );

-- 목록 뷰에 영업 상태와 출처를 더한다 (열은 끝에만 더할 수 있다)
create or replace view public.restaurant_list
with (security_invoker = true)
as
select
  r.id,
  r.slug,
  r.name,
  r.address,
  r.district,
  r.region,
  r.price_band,
  r.category_id,
  c.name as category_name,
  coalesce(s.review_count, 0) as review_count,
  s.bayesian_score,
  r.created_at,
  r.business_status,
  r.source
from public.restaurants r
join public.categories c on c.id = r.category_id
left join public.restaurant_scores s on s.restaurant_id = r.id
where r.merged_into is null and not r.is_hidden;

-- ── 가게 등록 중복 후보 ──
-- 이름에서 괄호 속 글·띄어쓰기·기호를 빼고 소문자로 (src/lib/rating/duplicate.ts 의 normalizeName과 같게)
create function private.name_key(p_name text)
returns text
language sql
immutable
set search_path = ''
as $$
  select regexp_replace(
    lower(regexp_replace(coalesce(p_name, ''), '\([^)]*\)|\[[^]]*\]|\{[^}]*\}|<[^>]*>', '', 'g')),
    '[^0-9a-z가-힣]', '', 'g')
$$;

-- 같은 시·군·구에서 이름의 두 글자 묶음이 하나라도 겹치는 가게를, 많이 겹치는 순서로.
-- 최종 판단(유사도 기준값)은 서버 코드가 한다. 시·군·구 하나에 가게가 수천 곳이어도 후보만 넘긴다.
create function public.duplicate_candidates(p_district text, p_name text, p_limit int default 50)
returns table (id bigint, name text, slug text, address text)
language sql
stable
set search_path = ''
as $$
  with k as (
    select private.name_key(p_name) as key
  ), g as (
    select case when char_length(k.key) < 2 then array[k.key]
      else array(select substr(k.key, i, 2) from generate_series(1, char_length(k.key) - 1) as i) end as grams
    from k
    where k.key <> ''
  ), scored as (
    select r.id, r.name, r.slug, r.address,
      (select count(*) from unnest(g.grams) as b where strpos(private.name_key(r.name), b) > 0) as hits
    from public.restaurants r, g
    where r.district = p_district and r.merged_into is null and not r.is_hidden
  )
  select s.id, s.name, s.slug, s.address
  from scored s
  where s.hits > 0
  order by s.hits desc, s.id
  limit least(greatest(p_limit, 1), 200)
$$;

-- ── 평가 저장: 폐업한 가게는 받지 않는다 (지난 평가는 그대로 남는다) ──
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
  perform public.recompute_restaurant_score(p_restaurant_id, p_bayes_c);
  return v_review_id;
end;
$$;

-- ── 가게 합치기: 공공데이터 연결도 남길 가게로 옮긴다 ──
-- 사용자 등록 가게를 남기고 공공데이터 가게를 없애도, 다음 가져오기가 남은 가게에 닿게.
create or replace function public.merge_restaurants(p_source bigint, p_target bigint, p_bayes_c numeric)
returns void
language plpgsql
set search_path = ''
as $$
declare
  v_users uuid[];
  v_src public.restaurants%rowtype;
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

  -- 인허가 번호·영업 상태·좌표: 남길 가게에 인허가 번호가 없을 때만 옮긴다
  select * into v_src from public.restaurants where id = p_source;
  if v_src.license_no is not null
     and (select license_no from public.restaurants where id = p_target) is null then
    update public.restaurants set license_no = null where id = p_source;
    update public.restaurants
    set license_no = v_src.license_no,
        business_status = v_src.business_status,
        lat = coalesce(lat, v_src.lat),
        lng = coalesce(lng, v_src.lng)
    where id = p_target;
  elsif v_src.lat is not null then
    update public.restaurants set lat = v_src.lat, lng = v_src.lng where id = p_target and lat is null;
  end if;

  update public.restaurants set merged_into = p_target where merged_into = p_source;
  update public.restaurants set merged_into = p_target where id = p_source;

  perform private.refresh_valid_review_count(u) from unnest(v_users) as u;
  perform public.recompute_restaurant_score(p_target, p_bayes_c);
  perform public.recompute_restaurant_score(p_source, p_bayes_c);
end;
$$;

-- ── 공공데이터 가져오기 ──
-- p_rows: [{license_no, name, address, district, region, lat, lng, category_id, business_status}, ...]
-- 이미 있는 가게(같은 license_no): 영업 상태·주소·좌표만 고친다. 이름·분류는 운영자가 고쳤을 수 있어 그대로 둔다.
-- 없는 가게: 영업 중이고 분류가 정해진 것만 넣는다 (SPEC §7-1 "영업 중인 가게만 넣는다").
-- 분류가 없는 줄(술집 등)도 보내는 까닭: 예전에 넣은 가게라면 폐업·주소 변경은 반영해야 해서.
create function public.import_public_restaurants(p_rows jsonb)
returns jsonb
language plpgsql
set search_path = ''
as $$
declare
  v_updated int;
  v_inserted int;
begin
  create temp table _import on commit drop as
  select distinct on (x.license_no) x.*
  from jsonb_to_recordset(p_rows) as x (
    license_no text, name text, address text, district text, region text,
    lat double precision, lng double precision, category_id bigint, business_status text
  )
  where x.license_no is not null
  order by x.license_no;

  with changed as (
    update public.restaurants r
    set business_status = i.business_status,
        address = i.address,
        district = i.district,
        region = i.region,
        lat = i.lat,
        lng = i.lng
    from _import i
    where r.license_no = i.license_no
      and (r.business_status, r.address, r.district, r.region, r.lat, r.lng)
          is distinct from (i.business_status, i.address, i.district, i.region, i.lat, i.lng)
    returning 1
  )
  select count(*) into v_updated from changed;

  with added as (
    insert into public.restaurants (source, license_no, name, address, district, region, lat, lng, category_id, business_status)
    select 'public_data', i.license_no, i.name, i.address, i.district, i.region, i.lat, i.lng, i.category_id, 'open'
    from _import i
    where i.business_status = 'open' and i.category_id is not null
      and not exists (select 1 from public.restaurants r where r.license_no = i.license_no)
    on conflict (license_no) do nothing
    returning 1
  )
  select count(*) into v_inserted from added;

  drop table _import;
  return jsonb_build_object('inserted', v_inserted, 'updated', v_updated);
end;
$$;

revoke execute on function private.name_key(text) from public, anon, authenticated;
revoke execute on function public.duplicate_candidates(text, text, int) from public, anon, authenticated;
revoke execute on function public.import_public_restaurants(jsonb) from public, anon, authenticated;
grant execute on function private.name_key(text) to service_role;
grant execute on function public.duplicate_candidates(text, text, int) to service_role;
grant execute on function public.import_public_restaurants(jsonb) to service_role;
