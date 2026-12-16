-- 영수증 인증 (docs/plans/2026-12-16-receipt.md)
-- 평가 하나에 인증 중이거나 인증된 영수증은 하나. 거절된 것은 기록으로 남고(올리기 횟수 세기), 다시 올릴 수 있다.
-- 사진은 비공개 저장소에 두고, 확인이 끝나면 지운다.
-- 공개되는 것은 reviews.receipt_verified(인증 여부)뿐이다. 날짜·거절 이유는 본인과 운영자만 본다.

create table public.receipts (
  id bigint generated always as identity primary key,
  review_id bigint not null references public.reviews (id) on delete cascade,
  user_id uuid not null references public.users (id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'verified', 'rejected')),
  image_path text,                          -- 저장소 안 경로. 확인이 끝나 사진을 지우면 null
  image_sha256 text not null check (image_sha256 ~ '^[0-9a-f]{64}$'),
  visit_date date,                          -- 영수증 날짜 (글자 읽기 또는 운영자)
  dedupe_key text check (char_length(dedupe_key) <= 40), -- 영수증 날짜|승인번호. 한 영수증을 두 평가에 못 쓰게
  name_found boolean,                       -- 글자 읽기에서 가게 이름을 찾았는지 (운영자 참고)
  reject_reason text check (char_length(reject_reason) <= 100),
  decided_by text check (decided_by in ('auto', 'admin')),
  created_at timestamptz not null default now(),
  decided_at timestamptz,
  check ((status = 'pending') = (decided_at is null))
);
create index receipts_review_id_idx on public.receipts (review_id);
create unique index receipts_review_open_idx on public.receipts (review_id) where status <> 'rejected';
-- 같은 사진은 한 번만 (거절된 사진도. 지운 평가의 영수증은 행과 함께 사라져 다시 쓸 수 있다)
create unique index receipts_image_sha256_idx on public.receipts (image_sha256);
-- 같은 영수증(날짜+승인번호)은 거절된 것을 빼고 한 번만
create unique index receipts_dedupe_key_idx on public.receipts (dedupe_key) where status <> 'rejected';
create index receipts_user_id_idx on public.receipts (user_id, created_at);
create index receipts_pending_idx on public.receipts (created_at) where status = 'pending';

-- 평가 목록에 보일 인증 표시. 영수증 상태가 바뀌면 아래 트리거가 맞춘다.
alter table public.reviews add column receipt_verified boolean not null default false;
grant select (receipt_verified) on public.reviews to anon, authenticated;

create function private.sync_receipt_verified()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_review_id bigint := case when tg_op = 'DELETE' then old.review_id else new.review_id end;
  v_verified boolean;
begin
  v_verified := exists (select 1 from public.receipts where review_id = v_review_id and status = 'verified');
  update public.reviews set receipt_verified = v_verified
  where id = v_review_id and receipt_verified is distinct from v_verified;
  return null;
end;
$$;

create trigger receipts_sync_review_verified
after insert or update of status or delete on public.receipts
for each row execute function private.sync_receipt_verified();

-- 브라우저는 쓰지 못하고, 로그인한 사람은 자기 영수증 상태만 읽는다 (사진 경로·해시는 못 읽음)
alter table public.receipts enable row level security;
revoke all on public.receipts from anon, authenticated;
grant select (id, review_id, user_id, status, visit_date, reject_reason, created_at, decided_at) on public.receipts to authenticated;
grant select, insert, update, delete on public.receipts to service_role;
create policy "내 영수증은 나만 읽기" on public.receipts for select to authenticated using ((select auth.uid()) = user_id);

-- 사진 저장소: 비공개. 저장소 정책을 만들지 않아 서버 키로만 읽고 쓴다.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('receipts', 'receipts', false, 3670016, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;
