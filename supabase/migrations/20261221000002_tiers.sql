-- 평가자 등급 T1~T3, 짝 비교, 중간 보상, 가게 조회수 (docs/TIERS.md, docs/plans/2026-12-21-tiers.md)
-- 기준 숫자는 앱 설정(src/config/tiers.ts)에서 인자로 받는다. 오를지 내릴지는 앱(src/lib/tiers.ts)이 정하고,
-- 여기서는 숫자를 세고, 고르고, 기록만 한다. 전부 서버(secret 키)만 쓴다. 브라우저는 이 표와 함수를 못 쓴다.
-- shortcut: 숫자는 부를 때마다 평가 표에서 바로 센다 (user_stats 캐시 표 없음). 사용자가 수만 명이 되어 밤 판정이나
--   내 평가 화면이 느려지면, TIERS.md §13-2의 user_stats 표를 만들어 평가 저장 때 갱신하도록 옮긴다.

-- ── 짝 비교: 서버가 질문을 띄울 때 한 줄 만들고, 답이 오면 채운다 (서버가 고른 짝에만 답할 수 있다) ──
create table public.pair_comparisons (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.users (id) on delete cascade,
  review_a_id bigint not null references public.reviews (id) on delete cascade, -- 방금 저장한 평가
  review_b_id bigint not null references public.reviews (id) on delete cascade, -- 비교 상대 (같은 분류, 전에 남긴 평가)
  score_a_snapshot smallint check (score_a_snapshot between 0 and 5),            -- 답한 시점의 점수. 판정 방식이 바뀌어도 다시 계산할 수 있게
  score_b_snapshot smallint check (score_b_snapshot between 0 and 5),
  winner text check (winner in ('a', 'b')),                                      -- null: 건너뜀 (또는 아직 답 없음)
  created_at timestamptz not null default now(),
  answered_at timestamptz,
  check (review_a_id <> review_b_id),
  check ((answered_at is null) = (score_a_snapshot is null) and (answered_at is null) = (score_b_snapshot is null)),
  check (answered_at is not null or winner is null)
);
-- 같은 두 평가는 순서를 바꿔서도 다시 묻지 않는다
create unique index pair_comparisons_pair_idx on public.pair_comparisons
  (user_id, least(review_a_id, review_b_id), greatest(review_a_id, review_b_id));
create index pair_comparisons_review_a_idx on public.pair_comparisons (review_a_id);
create index pair_comparisons_review_b_idx on public.pair_comparisons (review_b_id);
create index pair_comparisons_judged_idx on public.pair_comparisons (user_id, answered_at desc) where winner is not null;

-- ── 등급이 바뀐 기록 (운영자 화면) ──
create table public.tier_history (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.users (id) on delete cascade,
  from_tier smallint not null check (from_tier between 1 and 5),
  to_tier smallint not null check (to_tier between 1 and 5),
  reason text not null check (reason in ('promote', 'judgment_fail', 'season_reset', 'quota_out', 'test_pass', 'review_pass', 'admin')),
  created_at timestamptz not null default now(),
  check (from_tier <> to_tier)
);
create index tier_history_user_idx on public.tier_history (user_id, created_at desc);
create index tier_history_created_idx on public.tier_history (created_at desc);

-- ── T2 게이지 중간 보상. 한 번 열리면 다시 잠기지 않는다 ──
create table public.reward_unlocks (
  user_id uuid not null references public.users (id) on delete cascade,
  reward text not null check (reward in ('mini_report', 'impact_alerts', 'taste_match', 'full_report')),
  unlocked_at timestamptz not null default now(),
  primary key (user_id, reward)
);

-- ── 가게 화면을 연 횟수 (한국 날짜별). "내 평가 영향" 보상에 쓴다. 누가 열었는지는 남기지 않는다 ──
create table public.restaurant_views (
  restaurant_id bigint not null references public.restaurants (id) on delete cascade,
  view_date date not null,
  view_count int not null default 0 check (view_count >= 0),
  primary key (restaurant_id, view_date)
);

alter table public.pair_comparisons enable row level security;
alter table public.tier_history enable row level security;
alter table public.reward_unlocks enable row level security;
alter table public.restaurant_views enable row level security;
revoke all on public.pair_comparisons, public.tier_history, public.reward_unlocks, public.restaurant_views from anon, authenticated;
grant select, insert, update, delete on public.pair_comparisons, public.tier_history, public.reward_unlocks, public.restaurant_views
  to service_role;

-- ── 등급 판정에 쓰는 숫자 (TIERS.md §3, §6-1). p_user_ids가 null이면 전원 ──
-- 유효 평가 = is_valid이고 숨겨지지 않은 평가. 주 = 한국 시간 월요일 시작. 분류 = 대분류.
-- 짝 비교 일치율 = 최근 p_pair_window번의 판정 대상(답했고 두 점수가 다른 것) 중 높은 점수 쪽을 고른 비율.
create function public.tier_stats(p_user_ids uuid[], p_pair_window int)
returns table (
  user_id uuid,
  tier smallint,
  reviews int,
  weeks int,
  categories int,
  price_bands int,
  score_values int,
  max_score_ratio numeric,
  five_ratio numeric,
  pair_count int,
  pair_consistency numeric
)
language sql
stable
set search_path = ''
as $$
  with u as (
    select id, tier from public.users where p_user_ids is null or id = any (p_user_ids)
  ),
  v as (
    select r.user_id, r.taste_score, r.created_at, coalesce(c.parent_id, c.id) as top_category, s.price_band
    from public.reviews r
    join u on u.id = r.user_id
    join public.restaurants s on s.id = r.restaurant_id
    join public.categories c on c.id = s.category_id
    where r.is_valid and not r.is_hidden
  ),
  agg as (
    select v.user_id,
      count(*)::int as reviews,
      count(distinct date_trunc('week', v.created_at at time zone 'Asia/Seoul'))::int as weeks,
      count(distinct v.top_category)::int as categories,
      count(distinct v.price_band)::int as price_bands,
      count(distinct v.taste_score)::int as score_values,
      count(*) filter (where v.taste_score = 5)::numeric / count(*) as five_ratio
    from v
    group by v.user_id
  ),
  most as (
    select t.user_id, max(t.n)::numeric / sum(t.n) as max_score_ratio
    from (select v.user_id, v.taste_score, count(*) as n from v group by v.user_id, v.taste_score) t
    group by t.user_id
  ),
  pairs as (
    select t.user_id,
      count(*)::int as pair_count,
      avg(case when (t.winner = 'a') = (t.score_a_snapshot > t.score_b_snapshot) then 1 else 0 end) as pair_consistency
    from (
      select p.user_id, p.winner, p.score_a_snapshot, p.score_b_snapshot,
        row_number() over (partition by p.user_id order by p.answered_at desc, p.id desc) as rn
      from public.pair_comparisons p
      join u on u.id = p.user_id
      where p.winner is not null and p.score_a_snapshot <> p.score_b_snapshot
    ) t
    where t.rn <= p_pair_window
    group by t.user_id
  )
  select u.id, u.tier,
    coalesce(a.reviews, 0), coalesce(a.weeks, 0), coalesce(a.categories, 0), coalesce(a.price_bands, 0),
    coalesce(a.score_values, 0), coalesce(m.max_score_ratio, 0), coalesce(a.five_ratio, 0),
    coalesce(p.pair_count, 0), p.pair_consistency
  from u
  left join agg a on a.user_id = u.id
  left join most m on m.user_id = u.id
  left join pairs p on p.user_id = u.id
$$;

-- ── 등급 바꾸기: 지금 등급이 p_from일 때만 바꾸고 기록을 남긴다 (밤 판정과 저장 직후 판정이 겹쳐도 한 번만) ──
create function public.set_user_tier(p_user_id uuid, p_from smallint, p_to smallint, p_reason text)
returns boolean
language plpgsql
set search_path = ''
as $$
begin
  if p_from = p_to then
    return false;
  end if;
  update public.users set tier = p_to where id = p_user_id and tier = p_from;
  if not found then
    return false;
  end if;
  insert into public.tier_history (user_id, from_tier, to_tier, reason) values (p_user_id, p_from, p_to, p_reason);
  return true;
end;
$$;

-- ── 짝 비교 질문 만들기 (TIERS.md §6-3). 상대가 없으면 아무것도 돌려주지 않는다 ──
-- 상대: 같은 사람의 다른 유효 평가 중 같은 대분류. 같은 소분류를 먼저, 그다음 방금 준 점수와 다른 점수를 먼저, 나머지는 무작위.
create function public.ask_pair(p_user_id uuid, p_review_id bigint)
returns table (pair_id bigint, a_name text, b_name text)
language plpgsql
set search_path = ''
as $$
declare
  v_score smallint;
  v_category bigint;
  v_top bigint;
  v_a_name text;
  v_b_id bigint;
  v_b_name text;
  v_pair bigint;
begin
  select r.taste_score, s.category_id, coalesce(c.parent_id, c.id), s.name
    into v_score, v_category, v_top, v_a_name
  from public.reviews r
  join public.restaurants s on s.id = r.restaurant_id
  join public.categories c on c.id = s.category_id
  where r.id = p_review_id and r.user_id = p_user_id and r.is_valid and not r.is_hidden;
  if not found then
    return;
  end if;

  select r.id, s.name into v_b_id, v_b_name
  from public.reviews r
  join public.restaurants s on s.id = r.restaurant_id
  join public.categories c on c.id = s.category_id
  where r.user_id = p_user_id and r.id <> p_review_id and r.is_valid and not r.is_hidden
    and not s.is_hidden and s.merged_into is null
    and coalesce(c.parent_id, c.id) = v_top
    and not exists (
      select 1 from public.pair_comparisons p
      where p.user_id = p_user_id
        and least(p.review_a_id, p.review_b_id) = least(r.id, p_review_id)
        and greatest(p.review_a_id, p.review_b_id) = greatest(r.id, p_review_id)
    )
  order by (s.category_id = v_category) desc, (r.taste_score <> v_score) desc, random()
  limit 1;
  if not found then
    return;
  end if;

  insert into public.pair_comparisons (user_id, review_a_id, review_b_id)
  values (p_user_id, p_review_id, v_b_id)
  on conflict do nothing
  returning id into v_pair;
  if v_pair is null then
    return;
  end if;
  return query select v_pair, v_a_name, v_b_name;
end;
$$;

-- ── 짝 비교 답: 그 사람이 받은 질문에 한 번만. 답한 시점의 두 점수를 함께 남긴다. p_winner null은 건너뛰기 ──
create function public.answer_pair(p_user_id uuid, p_pair_id bigint, p_winner text)
returns boolean
language plpgsql
set search_path = ''
as $$
begin
  if p_winner is not null and p_winner not in ('a', 'b') then
    raise exception '고를 수 없는 답입니다' using errcode = '22023';
  end if;
  update public.pair_comparisons p set
    winner = p_winner,
    score_a_snapshot = a.taste_score,
    score_b_snapshot = b.taste_score,
    answered_at = now()
  from public.reviews a, public.reviews b
  where p.id = p_pair_id and p.user_id = p_user_id and p.answered_at is null
    and a.id = p.review_a_id and b.id = p.review_b_id;
  return found;
end;
$$;

-- ── 가게 화면 열기 한 번 세기. 그 가게를 평가한 사람이 연 것은 세지 않는다 (내 평가 영향은 남이 본 것) ──
create function public.record_view(p_restaurant_id bigint, p_viewer uuid)
returns void
language sql
set search_path = ''
as $$
  insert into public.restaurant_views (restaurant_id, view_date, view_count)
  select s.id, (now() at time zone 'Asia/Seoul')::date, 1
  from public.restaurants s
  where s.id = p_restaurant_id and not s.is_hidden and s.merged_into is null
    and not exists (select 1 from public.reviews r where r.user_id = p_viewer and r.restaurant_id = s.id)
  on conflict (restaurant_id, view_date) do update set view_count = public.restaurant_views.view_count + 1
$$;

-- ── 내 평가 영향: 최근 p_days일 동안 내가 평가한 가게를 연 횟수. 내가 평가한 다음 날부터만 센다 ──
-- 평가한 날 그 전에 내가 연 것이 섞이지 않게 (record_view는 날짜별 횟수만 남겨 몇 시에 열었는지 모른다)
create function public.my_impact(p_user_id uuid, p_days int)
returns table (restaurant_id bigint, name text, slug text, views int)
language sql
stable
set search_path = ''
as $$
  select s.id, s.name, s.slug, sum(v.view_count)::int
  from public.reviews r
  join public.restaurants s on s.id = r.restaurant_id
  join public.restaurant_views v on v.restaurant_id = s.id
  where r.user_id = p_user_id and r.is_valid and not r.is_hidden
    and v.view_date > (now() at time zone 'Asia/Seoul')::date - p_days
    and v.view_date > (r.created_at at time zone 'Asia/Seoul')::date
  group by s.id
  order by 4 desc, s.id
$$;

-- ── 짠 정도: 내 점수 − 그 가게의 다른 사람 평균, 의 평균 (TIERS.md §5-3). 다른 사람 평가가 없는 가게는 뺀다 ──
-- 대분류별 줄과, top_category_id가 null인 전체 줄 하나. 비교할 가게가 없으면 전체 줄의 saltiness가 null, places가 0.
create function public.taste_saltiness(p_user_id uuid)
returns table (top_category_id bigint, category_name text, saltiness numeric, places int)
language sql
stable
set search_path = ''
as $$
  with mine as (
    select r.restaurant_id, r.taste_score, coalesce(c.parent_id, c.id) as top
    from public.reviews r
    join public.restaurants s on s.id = r.restaurant_id
    join public.categories c on c.id = s.category_id
    where r.user_id = p_user_id and r.is_valid and not r.is_hidden
  ),
  diffs as (
    select m.top, m.taste_score - avg(o.taste_score) as d
    from mine m
    join public.reviews o on o.restaurant_id = m.restaurant_id and o.user_id <> p_user_id and o.is_valid and not o.is_hidden
    group by m.restaurant_id, m.top, m.taste_score
  )
  select d.top, c.name, round(avg(d.d), 2), count(d.d)::int
  from diffs d
  left join public.categories c on c.id = d.top
  group by grouping sets ((d.top, c.name), ())
$$;

-- ── 입맛 비슷한 평가자 (TIERS.md §5-3, 계산 방식은 docs/plans/2026-12-21-tiers.md) ──
-- 유효 평가 p_min_reviews건 이상인 사람 중에서,
-- 비슷함 = 0.5 × 자주 쓴 태그(상위 p_top_tags개) 자카드 + 0.5 × (1 − min(|짠 정도 차이|, 2) / 2).
-- 짠 정도를 한쪽이라도 못 구하면 태그만 본다. 0인 사람은 빼고 비슷한 순서로 p_limit명.
-- shortcut: 부를 때마다 전체 평가를 훑는다. 평가가 수십만 건이 되면 밤에 미리 계산해 표에 둔다.
create function public.taste_matches(p_user_id uuid, p_min_reviews int, p_top_tags int, p_limit int)
returns table (user_id uuid, nickname text, tier smallint, similarity numeric)
language sql
stable
set search_path = ''
as $$
  with v as (
    select r.id, r.user_id, r.restaurant_id, r.taste_score from public.reviews r where r.is_valid and not r.is_hidden
  ),
  eligible as (
    select v.user_id from v where v.user_id <> p_user_id group by v.user_id having count(*) >= p_min_reviews
  ),
  pool as (
    select e.user_id from eligible e union select p_user_id
  ),
  place as (
    select v.restaurant_id, sum(v.taste_score) as total, count(*) as n from v group by v.restaurant_id
  ),
  salt as (
    select v.user_id, avg(v.taste_score - (p.total - v.taste_score)::numeric / (p.n - 1)) as s
    from v
    join pool using (user_id)
    join place p using (restaurant_id)
    where p.n > 1
    group by v.user_id
  ),
  tag_rank as (
    select v.user_id, t.tag_id, row_number() over (partition by v.user_id order by count(*) desc, t.tag_id) as rk
    from v
    join pool using (user_id)
    join public.review_tags t on t.review_id = v.id
    group by v.user_id, t.tag_id
  ),
  top_tags as (
    select tr.user_id, tr.tag_id from tag_rank tr where tr.rk <= p_top_tags
  ),
  shared as (
    select o.user_id, count(*) as n
    from top_tags o
    join top_tags m on m.tag_id = o.tag_id and m.user_id = p_user_id
    where o.user_id <> p_user_id
    group by o.user_id
  ),
  sizes as (
    select tt.user_id, count(*) as n from top_tags tt group by tt.user_id
  ),
  scored as (
    select e.user_id,
      coalesce(sh.n::numeric / nullif(coalesce(so.n, 0) + coalesce(sm.n, 0) - coalesce(sh.n, 0), 0), 0) as jaccard,
      -- least()는 null을 건너뛰므로 null을 먼저 거른다
      case when ms.s is null or os.s is null then null else 1 - least(abs(ms.s - os.s), 2) / 2 end as closeness
    from eligible e
    left join shared sh on sh.user_id = e.user_id
    left join sizes so on so.user_id = e.user_id
    left join sizes sm on sm.user_id = p_user_id
    left join salt os on os.user_id = e.user_id
    left join salt ms on ms.user_id = p_user_id
  ),
  ranked as (
    select s.user_id,
      round(case when s.closeness is null then s.jaccard else 0.5 * s.jaccard + 0.5 * s.closeness end, 3) as similarity
    from scored s
  )
  select r.user_id, u.nickname, u.tier, r.similarity
  from ranked r
  join public.users u on u.id = r.user_id
  where r.similarity > 0
  order by r.similarity desc, r.user_id
  limit p_limit
$$;

-- ── 비슷한 평가자들이 높게 준 가게 중 내가 아직 평가하지 않은 곳 ──
create function public.taste_match_places(p_user_id uuid, p_peer_ids uuid[], p_min_score int, p_limit int)
returns table (restaurant_id bigint, name text, slug text, region text, peers int)
language sql
stable
set search_path = ''
as $$
  select s.id, s.name, s.slug, s.region, count(*)::int
  from public.reviews r
  join public.restaurants s on s.id = r.restaurant_id
  where r.user_id = any (p_peer_ids) and r.user_id <> p_user_id
    and r.is_valid and not r.is_hidden and r.taste_score >= p_min_score
    and not s.is_hidden and s.merged_into is null and s.business_status <> 'closed'
    and not exists (select 1 from public.reviews m where m.user_id = p_user_id and m.restaurant_id = s.id)
  group by s.id
  order by 5 desc, max(r.taste_score) desc, s.id
  limit p_limit
$$;

revoke execute on function
  public.tier_stats(uuid[], int),
  public.set_user_tier(uuid, smallint, smallint, text),
  public.ask_pair(uuid, bigint),
  public.answer_pair(uuid, bigint, text),
  public.record_view(bigint, uuid),
  public.my_impact(uuid, int),
  public.taste_saltiness(uuid),
  public.taste_matches(uuid, int, int, int),
  public.taste_match_places(uuid, uuid[], int, int)
from public, anon, authenticated;
grant execute on function
  public.tier_stats(uuid[], int),
  public.set_user_tier(uuid, smallint, smallint, text),
  public.ask_pair(uuid, bigint),
  public.answer_pair(uuid, bigint, text),
  public.record_view(bigint, uuid),
  public.my_impact(uuid, int),
  public.taste_saltiness(uuid),
  public.taste_matches(uuid, int, int, int),
  public.taste_match_places(uuid, uuid[], int, int)
to service_role;
