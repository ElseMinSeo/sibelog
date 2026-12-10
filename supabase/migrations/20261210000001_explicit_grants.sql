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
