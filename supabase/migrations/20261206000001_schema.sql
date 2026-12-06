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
