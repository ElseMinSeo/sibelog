# 시베로그 (Phase 1)

맛 하나만 0~5점으로 매기는 식당 평가 웹사이트. "시베로그"는 임시 이름이다 (`src/config/site.ts` 한 곳만 바꾸면 된다). 기준 문서는 `docs/SPEC.md`,
스펙에 없어서 대신 정한 것은 `docs/plans/2026-12-06-phase1.md`, 지금 상태와 남은 일은 `progress.md`.

| 문서 | 내용 |
|---|---|
| `docs/SPEC.md` | 기획 명세 (사용자 작성) |
| `PRODUCT.md` | 누구를 위해, 어떤 장면에서, 무엇이 다른지 |
| `DESIGN.md` | 디자인 요약 지도 (값과 규칙). 자세한 설명은 `.impeccable/design-full.md`, 컴포넌트 견본·움직임 값은 `.impeccable/design.json` |
| `progress.md` | 된 것, 확인한 것, 남은 일 |
| `.claude/` | impeccable 디자인 스킬(4.13.11)과 보조 에이전트 5개, 디자인 검사 hook (`settings.json`). overnight 스킬: "자러갈게"로 밤샘 개발을 맡기면 작업 브랜치 push까지 하고 오전 9시에 보고한다 (기록은 `docs/overnight/`). 화면 파일을 고치면 Claude Code가 자동으로 검사한다. 끄기: `.claude/skills/impeccable/scripts/impeccable hooks off` |
| `src/config/rating.ts` | 튜닝 숫자 (C, 최소 체류 시간, 태그 수 등)와 점수 문구 |
| `src/config/public-data.ts` | 공공데이터 가져오기 설정 (좌표계, 업태 → 분류 대응표) |

## 구조 한눈에

- Next.js 16 (App Router) + TypeScript + Tailwind CSS 4 + shadcn/ui + Supabase
- 브라우저는 읽기만 한다. 평가 저장·가게 등록 같은 쓰기는 전부 서버 액션이 하고, 서버 액션은
  로그인 확인 → 입력 검사(zod) → DB 함수 순서로 부른다. 그래서 사용자가 "유효한 평가"나
  "오래 머물렀다"를 스스로 만들어 넣을 수 없다.
- 가게 목록은 공공데이터(일반음식점 인허가 정보, 서울 열린데이터광장 또는 전국 표준데이터)에서 가져오고, 빠진 가게만 사용자가 등록한다 (SPEC §7-1).
  카카오·네이버 장소 검색 결과는 DB에 저장하지 않는다. 지도 그림만 카카오맵으로 보여 준다.
- 점수 계산(베이지안 평균)은 DB 함수 한 곳. 평가 글은 저장하면 바로 보이고, 가게 점수는
  매주 목요일 02시(한국 시간)에 분류별 평균(m)을 새로 잡아 모든 가게를 한꺼번에 다시 계산한다.

```
src/app/            화면과 서버 액션 (/, /search, /r/[slug], /add, /me, /login, /admin, /api/cron/weekly, /api/cron/daily, /api/view)
src/components/     점수 표시, 목록, 검색창, shadcn 컴포넌트(ui/)
src/lib/rating/     계산·검사 로직 (유효 판정, 체류 시간 토큰, 주소 읽기, 중복 검사, 표시 형식)
src/lib/publicdata/ 공공데이터 CSV 읽기 (UTF-8·CP949), 좌표 변환 (EPSG:5174 → WGS84), 한 줄 → 가게
scripts/            공공데이터 가져오기 (npm run import:public-data)
src/lib/supabase/   Supabase 연결 (브라우저용, 서버용, 관리자용)
supabase/migrations 테이블, 권한(RLS), DB 함수, 분류·태그 초안
supabase/tests      DB 테스트 (pgTAP)
tests/unit          로직 테스트 (Vitest)
tests/e2e           화면 흐름 테스트 (Playwright)
```

## 내 컴퓨터에서 돌리기

필요한 것: Node.js 22 이상, Docker (로컬 Supabase가 Docker로 돈다).

```bash
npm install
```

```bash
npx supabase start
```

처음 한 번은 몇 분 걸린다. 끝나면 마이그레이션과 분류·태그 초안이 자동으로 들어간다.
키를 확인한다:

```bash
npx supabase status -o env
```

`.env.example`을 `.env.local`로 복사하고 값을 채운다.

| `.env.local` | 넣을 값 |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | `API_URL` (보통 `http://127.0.0.1:54321`) |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | `PUBLISHABLE_KEY` |
| `SUPABASE_SECRET_KEY` | `SECRET_KEY` (서버 전용, 절대 커밋하지 않는다) |
| `NEXT_PUBLIC_SITE_URL` | `http://localhost:3000` |
| `CRON_SECRET` | 아무 긴 임의 문자열 |

```bash
npm run dev
```

http://localhost:3000 을 연다. 처음에는 가게가 하나도 없다. 아래 "가게 데이터 넣기"로 넣는다.

로컬에서는 로그인(카카오·Google·Apple)이 모두 꺼져 있어서 로그인 화면에 "아직 설정되지 않았다"는
안내가 나온다. 로그인이 필요한 화면은 e2e 테스트가 대신 확인한다 (테스트가 로컬 Supabase에 사용자를
직접 만들어 로그인 쿠키를 넣는다). 로컬에서 진짜 로그인을 시험하려면 `supabase/config.jsonc`에서
그 방법의 `enabled`를 `true`로 바꾸고, `.env.example`의 `SUPABASE_AUTH_EXTERNAL_…` 값을 셸 환경 변수로
넣은 채 `npx supabase stop` 후 `npx supabase start` 한다. 각 회사 콘솔의 Redirect URI는
`http://127.0.0.1:54321/auth/v1/callback`.

지도는 `NEXT_PUBLIC_KAKAO_MAP_KEY`(카카오 JavaScript 키)가 있을 때만 보인다. 없으면 "카카오맵에서 보기"
링크만 나온다. 키를 쓰려면 Kakao Developers의 그 앱에 `http://localhost:3000`을 Web 사이트 도메인으로 등록한다.

## 테스트

| 명령 | 무엇을 | 필요한 것 |
|---|---|---|
| `npm test` | 유효 판정, 체류 시간 토큰, 주소 읽기, 중복 검사, 표시 형식, 주소(URL) 처리, 로그인 버튼, 공공데이터 CSV·좌표 변환 | 없음 |
| `npm run test:db` | 권한(RLS), 점수 계산, 평가 저장, 주간 계산, 가게 합치기, 목록 뷰, 공공데이터 가져오기·폐업·중복 후보 | `supabase start` |
| `npm run test:e2e` | 실제 브라우저로 상세·검색·평가 저장·내 평가·가게 등록·운영자 화면·지도·폐업 가게 | `supabase start`, `.env.local` |
| `npm run lint` / `npm run typecheck` / `npm run build` | 코드 검사, 타입, 빌드 | 없음 |

- e2e는 로컬 Supabase에서만 돈다 (`tests/e2e/helpers.ts`가 주소를 확인하고 아니면 멈춘다).
- e2e가 만든 가게는 주소 끝에 `(e2e)`가 붙고, 사용자는 `e2e-…@test.local`이다. 다음 실행 전에 지운다.
- DB 테스트는 각 파일을 한 트랜잭션 안에서 돌리고 되돌린다. 로컬 DB에 남은 데이터가 있어도 결과가 같다.
- e2e는 카카오 지도 스크립트를 가로채 가짜로 바꾼다. 진짜 카카오로 요청이 나가지 않는다.

## 가게 데이터 넣기 (공공데이터)

서울 열린데이터광장의 「서울시 일반음식점 인허가 정보」(OA-16094) 화면에서 "내려받기(CSV)"로 받는다.
서울 전체 약 54만 줄(약 220MB, CP949)이고 폐업한 가게도 들어 있다. 데모에는 마포구만 넣었다
(`--only "서울특별시 마포구"`, 2026-12-10, 5,283곳).
전국 파일(공공데이터포털 「전국일반음식점표준데이터」)도 같은 명령으로 읽는다. 그 파일을 쓰면
`src/config/site.ts`의 출처 문구(`PUBLIC_DATA_CREDIT`)도 바꾼다.

1. 먼저 세어 보기만 한다. DB에 아무것도 쓰지 않는다.

   ```bash
   npm run import:public-data -- ~/Downloads/일반음식점.csv --only "서울특별시 마포구" --dry-run
   ```

   영업 중·폐업 수, 건너뛴 줄과 이유, 분류에 못 맞춘 업태가 나온다. 머리글에서 필요한 열을 못 찾으면
   어떤 열이 없는지 말하고 멈춘다 (그때는 `src/lib/publicdata/row.ts`의 열 이름 목록에 그 파일의 이름을 더한다).
2. 로컬 DB에 넣는다 (`--dry-run`을 뺀다). 가게 몇 곳을 열어 지도 핀이 실제 자리에 꽂히는지 본다.
3. 운영 DB에 넣을 때는 `.env.local`(또는 환경 변수)을 운영 값으로 바꾸고 `--yes`를 붙인다. 운영 주소면
   `--yes` 없이는 멈춘다. **운영 DB에 쓰는 일이니 확인한 뒤에.**
4. 한 달에 한 번쯤 새 파일로 같은 명령을 다시 돌린다. 새로 연 가게는 들어오고, 폐업한 가게는 "폐업"으로
   바뀐다 (평가는 남는다). 관리번호가 같은 가게는 이름·분류를 덮어쓰지 않으니, 운영자가 고친 이름은 지켜진다.

규칙:

- 새로 넣는 것은 영업 중이고 업태가 분류에 맞춰지는 가게만. 대응표는 `src/config/public-data.ts`
  (초안). 기타·뷔페·술집 등은 넣지 않는다. 휴업은 건드리지 않는다.
- 이름은 "(주)", "주식회사" 등을 빼서 보여 주고, 같은 가게인지는 관리번호(`license_no`)로만 판단한다.
- 좌표(EPSG:5174)는 위도·경도(WGS84)로 바꿔 저장한다. 좌표가 없는 가게는 지도 대신 주소로 카카오맵을 연다.
- 공공데이터 가게 화면 아래에 출처를 적는다 (공공누리 출처 표시).

## 데모 올리기 (Vercel + Supabase)

정식 오픈 전, 화면을 웹에서 만져 보는 용도. 로그인은 이메일 가입으로 한다 (체험 로그인은 2026-12-26에 없앴다).
Vercel 프로젝트는 이 저장소(`main`)에 연결되어 있고, `main`에 올리면 자동으로 다시 배포된다.

1. **Supabase 프로젝트 만들기.** supabase.com → New project. Region은 Northeast Asia (Seoul).
   DB 비밀번호는 따로 적어 둔다 (데모에는 안 쓰지만 나중에 필요하다).
2. **표 만들기.** 대시보드 SQL Editor → New query → [`supabase/demo-setup.sql`](supabase/demo-setup.sql) 내용을 전부 붙여 넣고 Run.
   새 프로젝트에 한 번만. 표·함수·권한·분류·태그가 생긴다.
   2026-12-10 전에 이 파일을 돌린 프로젝트는 [`supabase/migrations/20261210000001_explicit_grants.sql`](supabase/migrations/20261210000001_explicit_grants.sql)만
   한 번 더 돌린다. 안 돌리면 첫 화면과 검색이 `permission denied for table ...`로 500 오류가 난다.
   2026-12-11 전에 돌린 프로젝트는 [`supabase/migrations/20261211000001_browse_counts.sql`](supabase/migrations/20261211000001_browse_counts.sql)도
   한 번 돌린다 (홈의 동네·종류별 가게 수). 안 돌리면 첫 화면 아래쪽이 오류가 난다.
   그 뒤로도 `supabase/migrations`에 새 파일이 생기면, 배포 전에 아직 안 돌린 파일만 이름 순서대로 한 번씩 돌린다
   (2026-12-21: `20261221000001_receipt_flags.sql` → `20261221000002_tiers.sql`).
3. **이메일 가입 켜기.** 아래 "이메일 가입 메일 보내기"를 따른다. 안 하면 아무도 가입 메일을 받지 못한다.
4. **주소 등록.** Authentication → URL Configuration: Site URL `https://sibelog.vercel.app`,
   Redirect URLs에 `https://sibelog.vercel.app/**`.
5. **키 복사.** Project Settings → API Keys: publishable 키(`sb_publishable_…`)와 secret 키(`sb_secret_…`).
   프로젝트 주소(`https://<ref>.supabase.co`)는 대시보드 위쪽 Connect 또는 Settings → Data API에 있다.
6. **Vercel 환경 변수.** Vercel → sibelog 프로젝트 → Settings → Environment Variables:

   | 이름 | 값 |
   |---|---|
   | `NEXT_PUBLIC_SUPABASE_URL` | `https://<ref>.supabase.co` |
   | `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | `sb_publishable_…` |
   | `SUPABASE_SECRET_KEY` | `sb_secret_…` (Sensitive로. 절대 `NEXT_PUBLIC_`을 붙이지 않는다) |
   | `NEXT_PUBLIC_SITE_URL` | `https://sibelog.vercel.app` |
   | `CRON_SECRET` | (선택) 아무 긴 무작위 글자. 없으면 주간 점수 계산과 매일 등급 판정만 안 돈다 |

7. **다시 배포.** Deployments → 맨 위 배포 → ⋯ → Redeploy. 환경 변수는 다시 배포해야 들어간다.
8. `https://sibelog.vercel.app` → 로그인 → 회원가입.

- 환경 변수가 없거나 주소 모양이 틀리면 모든 화면이 500 오류다 (로그인 확인이 Supabase 주소부터 찾는다).
  Vercel → Logs의 빨간 줄에 `Invalid supabaseUrl`이 보이면 주소 값에 `<` `>` 같은 예시 글자가 남은 것이다.
- 새로 만든 Supabase 프로젝트는 새 표에 읽기 권한을 자동으로 주지 않는다. 그래서 권한을 마이그레이션에 직접 적는다
  (`20261210000001_explicit_grants.sql`). 새 표를 만들 때도 grant를 직접 적는다.
- 서버는 서울(`icn1`)에서 돈다 (`vercel.json`). Supabase도 서울이어야 빠르다.
- 이 SQL 파일로 만든 프로젝트에 나중에 `supabase db push`를 쓰려면 먼저
  `supabase migration repair --status applied 20261206000001 20261206000002 20261206000003 20261206000004 20261206000005 20261210000001 20261211000001`.

## 이메일 가입 메일 보내기

가입과 비밀번호 찾기는 메일로 확인 번호를 보낸다. Supabase 기본 메일은 프로젝트 팀원에게만, 한 시간에 2통까지만 가고,
무료 요금제는 메일 내용도 못 바꾼다. 그래서 보내는 메일 계정(SMTP)을 먼저 연결한다.

1. **보내는 메일 계정.** 받는 사람에게 이 주소가 보인다. 개인 메일 말고 서비스용 Gmail을 새로 만드는 편이 낫다.
   Google 계정에서 2단계 인증을 켜고 <https://myaccount.google.com/apppasswords>에서 앱 비밀번호 16자리를 만든다.
   Google 비밀번호를 바꾸면 앱 비밀번호가 지워지니 다시 만들어 넣는다.
2. **SMTP 연결.** Supabase → Authentication → Emails → SMTP Settings에서 Custom SMTP를 켠다. Host `smtp.gmail.com`, Port `465`,
   Username은 Gmail 주소, Password는 앱 비밀번호, Sender email은 같은 Gmail 주소, Sender name `시베로그`.
3. **메일 내용.** Authentication → Email Templates.
   - Confirm sign up: 제목 `시베로그 가입 확인 번호`, 본문은 [`supabase/templates/confirm-signup.html`](supabase/templates/confirm-signup.html)
   - Reset password: 제목 `시베로그 비밀번호 바꾸기 번호`, 본문은 [`supabase/templates/reset-password.html`](supabase/templates/reset-password.html)
   - 링크(`{{ .ConfirmationURL }}`)는 넣지 않는다. 링크도 되지만(`/auth/link`에서 비밀번호를 정한다), 누른 뒤 비밀번호를 안 정하고 나가면
     남의 이메일로 먼저 가입을 걸어 둔 사람의 비밀번호가 살아남을 수 있다.
4. **확인.** Authentication → Sign In / Providers에서 Email이 켜져 있고 **Confirm email도 켜져 있어야** 한다 (기본값).
   끄면 남의 이메일로도 가입된다. 사이트는 꺼진 것을 알아채면 가입을 막는다. Allow anonymous sign-ins는 끈다.
- **번호 대신 링크가 든 영어 메일이 오면** 3번이 아직 안 된 것이다 (Supabase 기본 메일). 링크를 눌러도 비밀번호를 정하고 로그인할 수 있다.
  링크는 Redirect URLs에 사이트 주소가 있어야 제대로 돌아온다 ("데모 올리기" 4번).
- **메일이 아예 안 오면** 한 시간 2통 한도를 넘겼거나("지금 보낼 수 있는 메일을 다 썼어요"가 나온다. 모든 사람이 같이 쓰는 한도다), 받는 사람이 Supabase 프로젝트 팀원이 아니거나, 1~2번 값이 틀린 것이다.
  까닭은 Supabase → Logs → Auth에 남는다.
- 보내는 양은 SMTP를 켜면 한 시간 30통이 기본이고 Authentication → Rate Limits에서 바꾼다.

## 운영에 올리기 (사용자 확인 후에만)

아래는 아직 하지 않았다. 운영 DB와 배포는 확인을 받은 뒤 진행한다.

1. **Supabase 프로젝트 만들기** (서울 리전 권장). 대시보드 Project Settings → API Keys에서
   publishable 키와 secret 키를 확인한다.
2. **DB 올리기.** 분류·태그 초안(`supabase/migrations/20261206000003_reference_data.sql`)을
   먼저 확정한다. 운영에 들어간 뒤 고치려면 새 마이그레이션이 필요하다.

   ```bash
   npx supabase link --project-ref <프로젝트 ref>
   ```

   ```bash
   npx supabase db push
   ```

3. **로그인 (카카오·Google·Apple).** 이메일 가입은 위 절. 여기서 켠 방법만 로그인 화면에 버튼이 나온다. Apple은 유료 계정이 없어 켜지 않기로 했다 (2026-12-26). 세 곳 모두 Redirect URI(콜백)는
   `https://<프로젝트 ref>.supabase.co/auth/v1/callback`이다.
   - **카카오**: Kakao Developers에서 앱을 만들고 카카오 로그인을 켠다. Supabase는 동의 항목
     `profile_nickname`, `profile_image`, `account_email` 세 가지를 요청한다. 앱의 동의 항목에 셋이 다
     설정되어 있지 않으면 카카오가 KOE205 오류를 낸다 (이메일 항목이 잠겨 있으면 비즈 앱 전환이 필요하다).
     Supabase 대시보드 Authentication → Sign In / Providers → Kakao: REST API 키와 Client Secret을 넣고,
     "Allow users without an email"을 켠다.
   - **Google**: Google Cloud Console → APIs & Services → Credentials에서 OAuth 클라이언트 ID(웹 애플리케이션)를
     만들고, 승인된 리디렉션 URI에 위 콜백 주소를 넣는다. OAuth 동의 화면도 채운다. Client ID와 Secret을
     Supabase → Providers → Google에 넣는다.
   - **Apple**: Apple Developer Program(유료) 계정이 필요하다. App ID에 Sign in with Apple을 켜고, Services ID를
     만들어 도메인과 Return URL(위 콜백)을 등록하고, Sign in with Apple 키(.p8)를 받는다. Supabase → Providers →
     Apple의 Client IDs에 Services ID를, Secret Key에 .p8로 만든 JWT를 넣는다. **이 비밀값은 길어야 6개월이면
     만료되니** 그 전에 다시 만들어 넣는다 (달력에 적어 둔다).
   - Authentication → URL Configuration: Site URL을 실제 사이트 주소로, Redirect URLs에
     `https://<사이트 주소>/auth/callback`을 넣는다.
   - 같은 사람이 다른 방법으로 로그인하면 다른 계정이 될 수 있다. Supabase는 확인된 이메일이 같을 때만 한
     계정으로 묶는데, 카카오는 이메일을 안 주는 경우가 많다. 그래서 로그인 화면에 "처음 로그인한 방법으로
     계속 로그인해 주세요"라고 적어 두었다.
   - 이름·이메일은 저장해도 화면에 보이지 않는다. 화면에는 `평가자-xxxxxx` 닉네임만 나온다.
4. **카카오맵 키.** Kakao Developers 앱 → 앱 키의 JavaScript 키를 `NEXT_PUBLIC_KAKAO_MAP_KEY`에 넣는다.
   플랫폼 → Web → 사이트 도메인에 실제 사이트 주소를 등록한다 (등록하지 않은 주소에서는 지도가 안 뜬다).
   앱 설정에서 카카오맵 사용을 따로 켜야 할 수 있다.
5. **Vercel 배포.** 이 저장소(`sibelog`)를 연결한다. 코드가 저장소 맨 위에 있어서 Root Directory는 비워 둔다.
   환경 변수: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`,
   `NEXT_PUBLIC_SITE_URL`, `CRON_SECRET`, `NEXT_PUBLIC_KAKAO_MAP_KEY`, (있으면) `NEXT_PUBLIC_CONTACT_EMAIL`.
   주간 점수 계산과 매일 등급 판정(02:00 KST)은 `vercel.json`의 Cron이 `CRON_SECRET`을 붙여 부른다.
6. **가게 데이터 넣기.** 위 "가게 데이터 넣기"의 3번 (운영 DB, `--yes`).
7. **운영자 지정.** 운영자가 될 사람이 한 번 로그인한 뒤, Supabase SQL Editor에서:

   ```sql
   insert into private.admins (user_id)
   select id from public.users where nickname = '평가자-xxxxxx'
   on conflict do nothing
   returning user_id;
   ```

   닉네임은 그 사람의 "내 평가" 화면에 보인다. 그 뒤 `/admin`이 열린다.
8. 대시보드 Advisors → Security Advisor 경고가 없는지 본다.

## 화면 문장과 번역

코드에는 한국어를 그대로 쓰고 `t("홈")`처럼 감싼다. 번역은 `src/lib/i18n/messages.ts` 한 곳에 [영어, 일본어, 중국어, 프랑스어] 순서로 적는다.
문장을 더하거나 고치면 여기 줄도 고쳐야 타입 검사(`npm run typecheck`)를 지난다. DB의 분류·태그를 더하면 그 이름도 여기에 적는다 (없으면 한국어로 보인다).
가게 이름이 어색하게 옮겨지면 `src/lib/i18n/name-words.ts`의 낱말 표에 더한다.

## 설정 바꾸기

튜닝 숫자는 `src/config/rating.ts` 한 곳에 있다. 바꾸면 다음 평가 저장부터 적용된다.
`BAYES_C`를 바꿨으면 운영자 화면의 "지금 다시 계산하기"를 누르거나 다음 주간 계산을 기다린다.
점수 계산 요일·시각을 바꾸려면 `vercel.json`의 `crons`(UTC)와 화면 문구 `SCORE_SCHEDULE`을 함께 고친다.
DB 제약과 짝인 값(`COMMENT_MAX`, `NAME_MAX`, `ADDRESS_MIN`, `ADDRESS_MAX`)은 마이그레이션도 함께 고친다.
평가자 등급 숫자와 켜고 끄기(`TIERS_ENABLED`)는 `src/config/tiers.ts`에 있다 (`docs/TIERS.md`).
