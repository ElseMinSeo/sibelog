-- 계정 지우기와 닉네임 바꾸기 (2026-12-16)

-- 계정을 지우기 전에 그 사람의 평가를 지우고, 평가가 있던 가게 점수를 다시 계산한다.
-- auth.users를 지우면 평가는 연쇄로 지워지지만 점수 캐시(restaurant_scores)는 옛 값으로 남기 때문이다.
-- 서버 전용 키로만 부른다. 지운 평가 개수를 돌려준다.
create function public.delete_user_reviews(p_user_id uuid, p_bayes_c numeric)
returns int
language plpgsql
set search_path = ''
as $$
declare
  v_ids bigint[];
  v_n int;
  v_id bigint;
begin
  with d as (delete from public.reviews where user_id = p_user_id returning restaurant_id)
  select coalesce(array_agg(distinct restaurant_id), '{}'), count(*) into v_ids, v_n from d;
  foreach v_id in array v_ids loop
    perform public.recompute_restaurant_score(v_id, p_bayes_c);
  end loop;
  return v_n;
end;
$$;
revoke execute on function public.delete_user_reviews(uuid, numeric) from public, anon, authenticated;
grant execute on function public.delete_user_reviews(uuid, numeric) to service_role;

-- 닉네임을 바꾼 때. 30일에 한 번만 바꾸게 서버가 센다. 공개하지 않는다 (공개 칸 grant에 넣지 않음).
alter table public.users add column nickname_changed_at timestamptz;

-- 직접 고른 닉네임은 대소문자 상관없이 겹치지 않게 한다.
-- 자동 닉네임(평가자-xxxxxx)은 겹칠 수 있어서 빼 둔다. 넣으면 드물게 가입이 막힌다. 직접 고를 때 '평가자'로 시작하지 못하게 한다.
create unique index users_nickname_unique_idx on public.users (lower(nickname)) where nickname_changed_at is not null;
