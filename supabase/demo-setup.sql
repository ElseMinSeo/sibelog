-- 데모용 Supabase에 표·함수·기본 데이터를 한 번에 만드는 파일.
-- supabase/migrations 의 파일들을 순서대로 이어 붙인 것이다 (직접 고치지 않는다).
-- 쓰는 법: Supabase 대시보드 → SQL Editor → New query → 이 파일 내용을 전부 붙여 넣고 Run. 새 프로젝트에 한 번만.
-- 마이그레이션을 고치면 다시 만든다: npm run db:setup-sql

-- ===== 20261206000001_schema.sql =====

-- 시베로그 Phase 1 스키마 (SPEC §5)
-- 규칙: 브라우저(anon, authenticated)는 읽기만 한다. 모든 쓰기는 서버가 secret 키로 DB 함수를 불러서 한다.
-- 그래서 쓰기 정책(insert/update/delete)은 하나도 없다.

create extension if not exists pg_trgm with schema extensions;
create schema if not exists private;

-- 음식 분류. parent_id로 2단계까지 (예: 한식 > 국밥·탕)
create table public.categories (
  id bigint generated always as identity primary key,
  name text not null check (char_length(btrim(name)) between 1 and 30),
  parent_id bigint references public.categories (id) on delete restrict,
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  unique nulls not distinct (parent_id, name)
);
create index categories_parent_id_idx on public.categories (parent_id);

create function private.categories_two_levels()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.parent_id is not null and exists (
    select 1 from public.categories where id = new.parent_id and parent_id is not null
  ) then
    raise exception '분류는 2단계까지만 만들 수 있습니다';
  end if;
  return new;
end;
$$;
create trigger categories_two_levels before insert or update of parent_id on public.categories
  for each row execute function private.categories_two_levels();

-- 맛 태그. axis = 평가 축, polarity = 긍정/부정/중립
-- category_id가 NULL이면 공통 태그, 값이 있으면 그 분류(또는 그 하위 분류) 전용
-- is_reason: 0점(부정)·5점(긍정) 이유 태그로 쓸 수 있는지
create table public.tags (
  id bigint generated always as identity primary key,
  label text not null check (char_length(btrim(label)) between 1 and 20),
  axis text not null check (axis in (
    'seasoning', 'ingredient', 'cooking', 'flavor', 'texture',   -- 맛 (점수와 같은 쪽)
    'portion', 'service', 'wait', 'atmosphere'                   -- 맛 말고 (점수와 분리해서 보여 줌)
  )),
  polarity text not null check (polarity in ('positive', 'negative', 'neutral')),
  category_id bigint references public.categories (id) on delete cascade,
  is_reason boolean not null default false,
  sort_order int not null default 0,
  unique nulls not distinct (category_id, label),
  check (not is_reason or polarity <> 'neutral')
);
create index tags_category_id_idx on public.tags (category_id);

-- 이름 → 주소 조각 → 슬러그. 예: 1042-연희동-손만두
create function private.slugify(t text)
returns text
language sql
immutable
set search_path = ''
as $$
  select btrim(regexp_replace(coalesce(t, ''), '[^0-9A-Za-z가-힣]+', '-', 'g'), '-')
$$;

create table public.restaurants (
  id bigint generated always as identity primary key,
  slug text not null default '',
  name text not null check (char_length(btrim(name)) between 1 and 60),
  address text not null check (char_length(btrim(address)) between 5 and 200),
  district text not null check (char_length(district) between 1 and 40),  -- 시·군·구 (중복 검사, 검색)
  region text not null check (char_length(region) between 1 and 40),      -- 동 또는 시·군·구 (주소, 제목)
  lat double precision,
  lng double precision,
  category_id bigint not null references public.categories (id),
  price_band smallint not null check (price_band between 1 and 5),       -- 1만원 미만 ~ 10만원 이상
  branch_of text check (char_length(branch_of) <= 60),                   -- 프랜차이즈 브랜드 이름 (평가는 지점 단위)
  is_hidden boolean not null default false,                              -- 운영자 숨김
  merged_into bigint references public.restaurants (id),                 -- 중복이라 합쳐졌으면 남은 가게
  created_at timestamptz not null default now(),
  created_by uuid references auth.users (id) on delete set null,
  check (merged_into is null or merged_into <> id)
);
create index restaurants_category_id_idx on public.restaurants (category_id);
create index restaurants_district_idx on public.restaurants (district);
create index restaurants_merged_into_idx on public.restaurants (merged_into);
create index restaurants_name_trgm_idx on public.restaurants using gin (name extensions.gin_trgm_ops);
create index restaurants_address_trgm_idx on public.restaurants using gin (address extensions.gin_trgm_ops);

create function private.set_restaurant_slug()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.slug := concat_ws('-', new.id::text,
    nullif(private.slugify(new.region), ''),
    nullif(private.slugify(new.name), ''));
  return new;
end;
$$;
create trigger restaurants_slug before insert or update of name, region on public.restaurants
  for each row execute function private.set_restaurant_slug();

-- 화면에 보여 줄 사용자 정보. auth.users에 사람이 생기면 자동으로 한 줄 생긴다.
create table public.users (
  id uuid primary key references auth.users (id) on delete cascade,
  nickname text not null check (char_length(btrim(nickname)) between 1 and 30),
  login_provider text,
  tier smallint not null default 1 check (tier between 1 and 5),  -- Phase 1은 전부 1
  valid_review_count int not null default 0,
  created_at timestamptz not null default now()
);

-- 카카오 이름은 실명인 경우가 많아서 쓰지 않는다. '평가자-xxxxxx'로 시작한다.
create function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.users (id, nickname, login_provider)
  values (
    new.id,
    '평가자-' || substr(replace(new.id::text, '-', ''), 1, 6),
    new.raw_app_meta_data ->> 'provider'
  );
  return new;
end;
$$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function private.handle_new_user();

-- 운영자 목록. API로 노출되지 않는 private 스키마에 둔다.
create table private.admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

create table public.reviews (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.users (id) on delete cascade,
  restaurant_id bigint not null references public.restaurants (id) on delete cascade,
  taste_score smallint not null check (taste_score between 0 and 5),
  value_score smallint check (value_score between 0 and 5),
  revisit_intent boolean,
  comment text check (char_length(comment) <= 300),
  dwell_ms int not null check (dwell_ms >= 0),
  is_valid boolean not null,
  is_hidden boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, restaurant_id)  -- 한 사람이 한 가게에 한 건. 다시 가면 고친다.
);
create index reviews_restaurant_id_idx on public.reviews (restaurant_id);

create table public.review_tags (
  review_id bigint not null references public.reviews (id) on delete cascade,
  tag_id bigint not null references public.tags (id) on delete restrict,
  primary key (review_id, tag_id)
);
create index review_tags_tag_id_idx on public.review_tags (tag_id);

-- 집계 캐시. 리뷰가 바뀔 때 그 가게 한 줄만 다시 계산한다. 유효 리뷰만 센다.
create table public.restaurant_scores (
  restaurant_id bigint primary key references public.restaurants (id) on delete cascade,
  review_count int not null default 0,
  raw_mean numeric(6, 4),
  bayesian_score numeric(6, 4),  -- 화면에 보여 주는 값. 유효 리뷰가 없으면 NULL
  dist_0 int not null default 0,
  dist_1 int not null default 0,
  dist_2 int not null default 0,
  dist_3 int not null default 0,
  dist_4 int not null default 0,
  dist_5 int not null default 0,
  revisit_rate numeric(5, 4),
  updated_at timestamptz not null default now()
);
create index restaurant_scores_bayesian_idx on public.restaurant_scores (bayesian_score desc nulls last);

-- 베이지안 평균의 m. 매일 밤 다시 계산한다. category_id가 NULL인 줄이 전체 평균.
create table public.score_priors (
  category_id bigint references public.categories (id) on delete cascade,
  mean numeric(6, 4) not null,
  review_count int not null,
  updated_at timestamptz not null default now(),
  unique nulls not distinct (category_id)
);

-- 신고와 정정 요청
create table public.reports (
  id bigint generated always as identity primary key,
  reporter_id uuid references public.users (id) on delete set null,
  target_type text not null check (target_type in ('restaurant', 'review', 'user')),
  target_id text not null check (char_length(target_id) between 1 and 64),
  reason text not null check (char_length(btrim(reason)) between 1 and 500),
  status text not null default 'open' check (status in ('open', 'resolved')),
  created_at timestamptz not null default now()
);
create index reports_status_idx on public.reports (status, created_at desc);
create index reports_reporter_id_idx on public.reports (reporter_id);

-- ── 권한 ───────────────────────────────────────────────────────────────
alter table public.categories enable row level security;
alter table public.tags enable row level security;
alter table public.restaurants enable row level security;
alter table public.users enable row level security;
alter table public.reviews enable row level security;
alter table public.review_tags enable row level security;
alter table public.restaurant_scores enable row level security;
alter table public.score_priors enable row level security;
alter table public.reports enable row level security;
alter table private.admins enable row level security;

-- 브라우저 쪽 역할은 쓰기 권한 자체가 없다 (RLS 위에 한 겹 더).
revoke insert, update, delete, truncate on all tables in schema public from anon, authenticated;
revoke all on schema private from anon, authenticated;

create policy "분류는 누구나 읽기" on public.categories for select to anon, authenticated using (true);
create policy "태그는 누구나 읽기" on public.tags for select to anon, authenticated using (true);
create policy "숨기지 않은 가게는 누구나 읽기" on public.restaurants for select to anon, authenticated
  using (not is_hidden);
create policy "가게 점수는 누구나 읽기" on public.restaurant_scores for select to anon, authenticated using (true);
create policy "평가자 공개 정보는 누구나 읽기" on public.users for select to anon, authenticated using (true);
create policy "숨기지 않은 평가는 누구나, 내 평가는 나도 읽기" on public.reviews for select to anon, authenticated
  using (not is_hidden or (select auth.uid()) = user_id);
create policy "평가 태그는 누구나 읽기" on public.review_tags for select to anon, authenticated using (true);
-- score_priors, reports: 정책 없음 = 브라우저에서 못 읽는다 (산식의 수치는 비공개, 신고는 운영자만)

-- 공개하지 않는 열: 체류 시간, 유효 판정(조용히 적용), 로그인 방식
revoke select on public.reviews from anon, authenticated;
grant select (id, user_id, restaurant_id, taste_score, value_score, revisit_intent, comment,
  is_hidden, created_at, updated_at) on public.reviews to anon, authenticated;
revoke select on public.users from anon, authenticated;
grant select (id, nickname, tier, valid_review_count, created_at) on public.users to anon, authenticated;

-- ===== 20261206000002_functions.sql =====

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

-- ===== 20261206000003_reference_data.sql =====

-- ⚠️ 초안: 분류와 태그 목록 (SPEC §15 "Phase 1 전에 정해야 함")
-- 아직 확정되지 않았다. 사용자 목업(맛 평가 시트)의 태그를 바탕으로 만든 시작용 목록이다.
-- 운영 DB에 처음 올리기(db push) 전에 이 파일을 고치면 된다. 올린 뒤에는 새 마이그레이션으로 고친다.

-- 분류 (2단계)
with top (name, sort_order) as (
  values ('한식', 10), ('중식', 20), ('일식', 30), ('양식', 40), ('아시아', 50), ('분식', 60), ('카페·디저트', 70)
)
insert into public.categories (name, sort_order) select name, sort_order from top;

with child (parent, name, sort_order) as (
  values
    ('한식', '국밥·탕', 1), ('한식', '냉면·국수', 2), ('한식', '만두', 3), ('한식', '고기구이', 4),
    ('한식', '찌개·백반', 5), ('한식', '족발·보쌈', 6), ('한식', '해산물', 7), ('한식', '치킨', 8),
    ('중식', '짜장·짬뽕', 1), ('중식', '중식 요리', 2),
    ('일식', '초밥·회', 1), ('일식', '라멘', 2), ('일식', '돈가스', 3), ('일식', '덮밥·우동', 4),
    ('양식', '파스타·피자', 1), ('양식', '버거', 2), ('양식', '스테이크', 3),
    ('아시아', '쌀국수', 1), ('아시아', '태국 음식', 2), ('아시아', '인도 음식', 3),
    ('분식', '떡볶이', 1), ('분식', '김밥', 2),
    ('카페·디저트', '빵', 1), ('카페·디저트', '디저트', 2)
)
insert into public.categories (name, parent_id, sort_order)
select c.name, p.id, c.sort_order
from child c join public.categories p on p.name = c.parent and p.parent_id is null;

-- 공통 맛 태그. is_reason = 0점(부정)·5점(긍정)을 줄 때 이유로 고를 수 있는 태그
insert into public.tags (label, axis, polarity, is_reason, sort_order) values
  ('재료가 좋음',         'ingredient', 'positive', true,  10),
  ('간이 정확함',         'seasoning',  'positive', true,  20),
  ('조리가 정확함',       'cooking',    'positive', true,  30),
  ('처음 먹어보는 맛',    'flavor',     'positive', true,  40),
  ('간이 센 편',          'seasoning',  'neutral',  false, 50),
  ('간이 약한 편',        'seasoning',  'neutral',  false, 60),
  ('간이 안 맞음',        'seasoning',  'negative', true,  70),
  ('재료가 신선하지 않음', 'ingredient', 'negative', true,  80),
  ('덜 익거나 탐',        'cooking',    'negative', true,  90),
  ('잡내가 남',           'flavor',     'negative', true, 100);

-- 맛 말고: 점수에 들어가지 않고 따로 보여 주는 태그
insert into public.tags (label, axis, polarity, is_reason, sort_order) values
  ('든든함',      'portion',    'neutral',  false, 210),
  ('친절함',      'service',    'positive', false, 220),
  ('불친절함',    'service',    'negative', false, 230),
  ('웨이팅 김',   'wait',       'neutral',  false, 240),
  ('바로 들어감', 'wait',       'neutral',  false, 250),
  ('분위기 좋음', 'atmosphere', 'positive', false, 260),
  ('시끄러움',    'atmosphere', 'negative', false, 270);

-- 분류 전용 태그 (예시)
insert into public.tags (label, axis, polarity, is_reason, sort_order, category_id)
select t.label, t.axis, t.polarity, false, t.sort_order, c.id
from (values
  ('만두', '만두피가 얇음', 'texture', 'positive', 110),
  ('만두', '속이 꽉 참',   'ingredient', 'positive', 120),
  ('국밥·탕', '국물이 진함', 'flavor', 'positive', 110)
) as t (category, label, axis, polarity, sort_order)
join public.categories c on c.name = t.category and c.parent_id is not null;

-- ===== 20261206000004_restaurant_list.sql =====

-- 검색·홈 목록용 뷰: 가게 + 점수 + 분류 이름. 합쳐졌거나 숨긴 가게는 뺀다.
-- security_invoker: 부르는 사람의 권한과 RLS로 읽는다 (뷰가 RLS를 건너뛰지 않게).
create view public.restaurant_list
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
  r.created_at
from public.restaurants r
join public.categories c on c.id = r.category_id
left join public.restaurant_scores s on s.restaurant_id = r.id
where r.merged_into is null and not r.is_hidden;

-- 뷰는 읽기만. Supabase 기본 권한이 새 객체에 쓰기 권한을 주므로 거둔다.
revoke all on public.restaurant_list from anon, authenticated;
grant select on public.restaurant_list to anon, authenticated;

-- 앞으로 만드는 테이블·뷰도 anon/authenticated에 쓰기 권한이 자동으로 붙지 않게
alter default privileges in schema public revoke insert, update, delete, truncate on tables from anon, authenticated;
alter default privileges in schema public revoke execute on functions from public, anon, authenticated;

-- ===== 20261206000005_public_data.sql =====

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

-- ===== 20261210000001_explicit_grants.sql =====

-- 앱이 기대는 테이블 권한을 직접 준다.
-- 로컬 Supabase(CLI)는 public 스키마의 새 테이블에 anon·authenticated 읽기와 service_role 전체 권한을 자동으로 주지만,
-- 새로 만든 호스팅 프로젝트는 주지 않는다. 그래서 운영에서 "permission denied for table ..."가 났다.
-- 로컬에서는 이미 있는 권한이라 바뀌는 것이 없다. 누가 무엇을 보는지는 여전히 RLS 정책이 정한다.
-- 새 테이블을 만드는 마이그레이션은 이 파일처럼 grant를 직접 적는다.

-- 손님·로그인 사용자 읽기. reviews·users는 공개할 칸만 이미 따로 줬다 (20261206000001_schema.sql).
grant select on public.categories, public.tags, public.restaurants, public.restaurant_scores,
  public.review_tags, public.score_priors, public.reports
  to anon, authenticated;

-- 서버 전용 키. 쓰기는 모두 이 키로 한다.
grant select, insert, update, delete on all tables in schema public to service_role;

-- id 번호 생성기.
grant usage, select, update on all sequences in schema public to anon, authenticated, service_role;

-- ===== 20261211000001_browse_counts.sql =====

-- 홈 "동네로 찾기"·"종류로 찾기" 옆에 붙는 가게 수 (영업 중인 가게만, 숨김·합쳐진 가게 빼고).
-- kind = 'region': 동네(동)별. 같은 이름의 동이 다른 구에 있을 수 있어 district로 나눈다.
-- kind = 'category': 맨 위 분류별. 하위 분류의 가게도 더한다. 가게가 없는 분류도 0으로 나온다.
-- security_invoker: 부르는 사람의 권한과 RLS로 센다 (restaurant_list와 같다).
create view public.browse_counts
with (security_invoker = true)
as
select 'region'::text as kind, r.district, r.region as name, 0 as sort_order, count(*)::int as restaurant_count
from public.restaurants r
where r.merged_into is null and not r.is_hidden and r.business_status = 'open'
group by r.district, r.region
union all
select 'category'::text, null, top.name, top.sort_order, count(r.id)::int
from public.categories top
join public.categories c on coalesce(c.parent_id, c.id) = top.id
left join public.restaurants r
  on r.category_id = c.id and r.merged_into is null and not r.is_hidden and r.business_status = 'open'
where top.parent_id is null
group by top.id, top.name, top.sort_order;

-- 읽기만. 호스팅 프로젝트는 새 뷰에 권한을 주지 않으므로 직접 준다 (20261210000001_explicit_grants.sql).
revoke all on public.browse_counts from anon, authenticated;
grant select on public.browse_counts to anon, authenticated, service_role;
