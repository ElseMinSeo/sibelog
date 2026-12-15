-- 가게 등록 한도 (src/lib/rate-limit.ts): 한 사람이 최근 한 시간에 등록한 가게 수를 센다.
-- 공공데이터 가게는 created_by가 비어 있으므로 사람이 등록한 가게만 담는다.
create index restaurants_created_by_idx on public.restaurants (created_by, created_at) where created_by is not null;
