---
name: 시베로그
description: 마포구 가게를 맛 점수로 찾는 검색 포털. 퇴근길 밤거리 색, 점수만 불이 켜진다.
colors:
  night-background: "#0E121A"
  night-foreground: "#EEE8DC"
  night-card: "#161B25"
  night-accent: "#1E2431"
  night-muted-foreground: "#9DA3B0"
  night-border: "#283041"
  night-input: "#767F93"
  night-score: "#F4B04F"
  night-score-foreground: "#0E121A"
  night-destructive: "#FF8B7B"
  day-background: "#F1EDE5"
  day-foreground: "#111723"
  day-card: "#E9E4DA"
  day-accent: "#E1DBCE"
  day-muted-foreground: "#625C4F"
  day-border: "#D7CFBE"
  day-input: "#89806C"
  day-score: "#0B4FB0"
  day-score-foreground: "#F1EDE5"
  day-destructive: "#B42318"
typography:
  display:
    fontFamily: "Pretendard Variable, Pretendard, -apple-system, system-ui, Apple SD Gothic Neo, Noto Sans KR, sans-serif"
    fontSize: "38px"
    fontWeight: 700
    lineHeight: 1.25
    letterSpacing: "-0.025em"
  score:
    fontFamily: "Pretendard Variable, Pretendard, sans-serif"
    fontSize: "40px"
    fontWeight: 700
    lineHeight: 1
    letterSpacing: "-0.025em"
    fontFeature: "\"tnum\""
  headline:
    fontFamily: "Pretendard Variable, Pretendard, sans-serif"
    fontSize: "28px"
    fontWeight: 700
    lineHeight: 1.375
    letterSpacing: "-0.025em"
  title:
    fontFamily: "Pretendard Variable, Pretendard, sans-serif"
    fontSize: "20px"
    fontWeight: 700
    lineHeight: 1.4
    letterSpacing: "-0.025em"
  body:
    fontFamily: "Pretendard Variable, Pretendard, sans-serif"
    fontSize: "16px"
    fontWeight: 400
    lineHeight: 1.6
    letterSpacing: "-0.01em"
  body-sm:
    fontFamily: "Pretendard Variable, Pretendard, sans-serif"
    fontSize: "15px"
    fontWeight: 400
    lineHeight: 1.6
    letterSpacing: "-0.01em"
  meta:
    fontFamily: "Pretendard Variable, Pretendard, sans-serif"
    fontSize: "13px"
    fontWeight: 400
    lineHeight: 1.6
    letterSpacing: "-0.01em"
  tab-label:
    fontFamily: "Pretendard Variable, Pretendard, sans-serif"
    fontSize: "12px"
    fontWeight: 500
    lineHeight: 1.6
rounded:
  sm: "0px"
  md: "0px"
  lg: "0px"
  xl: "0px"
  2xl: "0px"
  full: "0px"
spacing:
  unit: "4px"
  gutter: "16px"
  gutter-md: "24px"
  section: "48px"
  section-md: "64px"
  container: "1152px"
  touch: "44px"
  cta: "48px"
  header: "56px"
  tabbar: "64px"
components:
  button-primary:
    backgroundColor: "{colors.night-foreground}"
    textColor: "{colors.night-background}"
    rounded: "{rounded.lg}"
    height: "48px"
    padding: "0 20px"
  button-outline:
    backgroundColor: "{colors.night-card}"
    textColor: "{colors.night-foreground}"
    rounded: "{rounded.lg}"
    height: "44px"
    padding: "0 16px"
  button-outline-hover:
    backgroundColor: "{colors.night-accent}"
  score-button-selected:
    backgroundColor: "{colors.night-score}"
    textColor: "{colors.night-score-foreground}"
    rounded: "{rounded.lg}"
    height: "56px"
  input-search:
    backgroundColor: "{colors.night-background}"
    textColor: "{colors.night-foreground}"
    rounded: "{rounded.lg}"
    height: "48px"
    typography: "{typography.body}"
  region-tile:
    backgroundColor: "{colors.night-card}"
    textColor: "{colors.night-foreground}"
    rounded: "{rounded.xl}"
    padding: "16px"
  region-tile-hover:
    backgroundColor: "{colors.night-accent}"
  region-chip:
    backgroundColor: "{colors.night-card}"
    textColor: "{colors.night-foreground}"
    rounded: "{rounded.full}"
    height: "44px"
    padding: "0 16px"
  list-row:
    backgroundColor: "{colors.night-card}"
    textColor: "{colors.night-foreground}"
    rounded: "{rounded.xl}"
  tabbar:
    backgroundColor: "{colors.night-background}"
    textColor: "{colors.night-muted-foreground}"
    height: "64px"
    typography: "{typography.tab-label}"
  header:
    backgroundColor: "{colors.night-background}"
    textColor: "{colors.night-foreground}"
    height: "56px"
---

# Design System: 시베로그

규칙의 근거는 `docs/SPEC.md` §9. 값의 원본은 `src/app/globals.css`(색·질감·움직임)와 각 컴포넌트다. 위 머리말(YAML)의 값이 기준이고,
아래 글은 그 값을 어디에 왜 쓰는지 설명한다. 짝 파일 `.impeccable/design.json`에 움직임·그림자·중단점과 컴포넌트 견본이 있다.

바뀐 기록:
- 2026-12-06: §9의 "다크모드 없음", "그라데이션·그림자 장식 금지"를 사용자 요청으로 바꿨다 (밤·낮 테마 두 개, 버튼 질감).
- 2026-12-11: 웹 리디자인 (사용자 승인). 포털형 홈, 폰 아래 탭 막대, 스크롤하면 숨는 머리말, 가게 상세 위 뒤로·공유,
  홈 화면에 추가(PWA), 동네·종류 옆 가게 수, 결과 없을 때 동네 추천, 움직임 "보통". 이 파일을 DESIGN.md 형식
  (머리말 + 여덟 절)으로 다시 묶었다. 색 값과 기존 규칙은 그대로다.

## Overview

**Creative North Star: "퇴근길 정류장의 행선지 판"**

어두운 밤거리에서 버스 행선지 LED만 또렷이 켜져 있듯, 화면은 조용한 면과 1px 선으로 서고 점수만 불이 켜진다.
화면 종류는 "작업·읽기"라서 익숙하고 정밀하게 만든다. 꾸밈보다 점수와 분포가 먼저 읽히는 것이 목표다.

홈은 검색 포털이다. 첫 화면은 검색이 주인공이고, 그 아래에서 곧바로 "동네로 찾기·종류로 찾기"가 실제 가게 수와 함께
펼쳐진다. 사진이 없으므로 타일은 글자와 숫자로만 선다. 동네 목록은 노선도의 정류장처럼 이름과 숫자가 같은 줄 리듬으로 읽힌다.
폰에서는 웹앱처럼 쓴다: 아래 탭 막대, 내리면 숨는 머리말, 홈 화면에 추가.

참고한 사이트(2026-12-11 리디자인): 미쉐린 가이드·타베로그·블루리본·the50의 정보 구조(포털형 홈, 동네·종류 묶음, 가게 수),
그 전에는 Raycast의 표면 단계·1px 선·자판 키 질감. 로고·문구·사진·강조색·코드는 가져오지 않았다.

**Key Characteristics:**
- 밤 테마가 기본, 낮 테마는 밤 색을 그대로 뒤집은 값
- 강조색은 점수에만
- 깊이는 면의 단계와 1px 선
- 버튼은 자판 키 질감
- Pretendard 한 가족, 위계는 크기와 굵기로만
- 움직임은 보통: 150~250ms, 빨리 출발해 부드럽게 멈춤

## Colors

남색이 도는 검은 하늘 바탕, 그 불빛을 받은 따뜻한 흰 글자, 가로등·버스 LED 호박색 점수 하나. 퇴근길 밤거리 사진(버스 정류장,
밤 도로, 시내버스)에서 뽑았다.

### Primary
- **행선지 LED 호박** (밤 `#F4B04F`) / **뒤집은 파랑** (낮 `#0B4FB0`): `score`. **점수와 (나중에) 티어에만.** 큰 점수 숫자,
  분포 막대, 고른 점수 버튼, 홈의 "점수 읽는 법" 숫자. 그 위 글자는 `score-foreground`(바탕색과 같은 값).

### Neutral
- **밤하늘 남흑** (밤 `#0E121A`) / **크림 종이** (낮 `#F1EDE5`): `background`. 바탕, 머리말, 아래 탭 막대.
- **가로등 받은 흰색** (밤 `#EEE8DC`) / **먹색** (낮 `#111723`): `foreground` = `primary`. 글자와 주 버튼. 주 버튼은 강조색이 아니다.
- **한 단계 위 면** (밤 `#161B25`) / (낮 `#E9E4DA`): `card` = `muted` = `popover`. 카드·목록·타일·점수 상자·꼬리말.
- **눌린 면** (밤 `#1E2431`) / (낮 `#E1DBCE`): `accent` = `secondary`. 카드 위에서 누르거나 올렸을 때 (한 단계 더).
- **보조 글자** (밤 `#9DA3B0`, 7.4:1) / (낮 `#625C4F`, 5.7:1): `muted-foreground`. 부제, 메타, 가게 수 뒤 "곳", 탭 막대의 꺼진 탭. 포커스 링(`ring`)도 이 값.
- **선** (밤 `#283041`) / (낮 `#D7CFBE`): `border` = `track`. 1px 선, 분포 막대의 빈 부분.
- **입력 테두리** (밤 `#767F93`) / (낮 `#89806C`): `input`. 입력칸 테두리(두 테마 3:1 이상), 타일에 올렸을 때 테두리, 스크롤 막대.
- **오류 빨강** (밤 `#FF8B7B`) / (낮 `#B42318`): `destructive`. 입력 오류. **뒤집지 않는다** (뒤집으면 청록이 되어 오류로 읽히지 않는다).

### Named Rules
**The 한 등불 Rule.** 강조색은 하나, 점수에만 쓴다. 링크·주 버튼·포커스·가게 수·선택된 탭에 쓰지 않는다 (점수에만 눈이 가게).

**The 한 색 막대 Rule.** 분포 막대 여섯 줄은 전부 같은 `score` 색. 0점 빨강·5점 초록 같은 판정 색 금지.

**The 뒤집기 Rule.** 낮 테마의 모든 색은 밤 색의 R·G·B를 각각 255에서 뺀 값이다. 남색 바탕 → 크림색 종이, 호박색 점수 → 파란 점수.
밤에 바탕보다 한 단계 밝던 카드는 낮에 한 단계 어두워진다. 뒤집지 않는 것은 넷뿐이다:
- 오류 빨강
- 로그인 버튼의 회사 색 (밤에는 각 회사가 어두운 바탕용으로 정한 모양)
- 빛과 그림자 (버튼 윗면 빛 줄, 대화상자 뒤 어둡게)
- 카카오맵 지도

### 테마 바꾸기
- 머리말 오른쪽 해·달 버튼으로 바꾼다. 쿠키 `theme`(`night`/`day`)에 1년 기억하고, 서버가 첫 HTML부터 그 테마로 그린다(깜빡임 없음).
  `color-scheme`, 휴대폰 주소창 색(`theme-color`), PWA 매니페스트 색(밤 값)도 맞춘다.
- 두 테마 모두 글자 대비 4.5:1 이상, 입력칸 테두리 3:1 이상. `tests/unit/theme.test.ts`가 뒤집기와 대비를 검사한다.
- 고른 글자 바탕(`::selection`)은 글자색 22%, 입력 커서는 글자색.

## Typography

**Body Font:** Pretendard (`pretendard` 패키지의 dynamic-subset CSS, 없으면 시스템 한글 글꼴)

**Character:** 한 가족만 쓴다. 제목과 숫자는 굵고 조금 좁게(-0.025em), 본문은 넉넉한 줄 간격으로 편하게 읽힌다.

### Hierarchy
- **Display** (700, 26px → md 34px → lg 38px, 1.25): 홈 h1 한 줄. `text-balance`.
- **Score** (700, 40px, 1, tabular): 가게 상세의 큰 점수 숫자. 밤에만 LED처럼 살짝 번진다 (낮에는 번짐이 얼룩처럼 보여서 뺐다).
- **Headline** (700, 24px → md 28px, 1.375): 가게 상세 h1(가게 이름).
- **Title** (700, 20px): 홈 구역 제목("동네로 찾기" 등). 검색의 "동네로 찾기"는 18px.
- **Tile name** (600, 17~20px): 동네·종류 타일 이름. 가게 수 숫자는 700, 24px → md 28px, tabular.
- **Body** (400, 16px, 1.6): 본문, 목록의 가게 이름(600).
- **Body-sm** (15px): 부제, 보조 설명, 동네 줄, 칩.
- **Meta** (13px): 가장 작은 메타 정보, 출처, 칩 안의 숫자.
- **Tab label** (500, 12px): 아래 탭 막대 글자. 켜진 탭은 600.

### Named Rules
**The 한글 줄 Rule.** `body`는 `word-break: keep-all; line-height: 1.6; letter-spacing: -0.01em` (SPEC §9 필수). 낱말 중간에서 줄을 바꾸지 않는다.

**The 숫자 칸 Rule.** 점수, 개수, 가게 수처럼 숫자가 세로로 겹쳐 읽히는 곳은 `tabular-nums`. 숫자는 `Intl.NumberFormat("ko-KR")`로 쓴다(1,174).

## Layout

- **그릇:** 가운데 정렬, 최대 너비 1152px(`max-w-6xl`). 좌우 여백 폰 16px, md부터 24px. 검색 결과처럼 목록 하나만 있는 화면은 768px(`max-w-3xl`).
- **간격:** 4px 배수(Tailwind 기본 단위). 홈 구역 사이 48px, md부터 64px. 구역 제목 아래 16px.
- **중단점:** md 768px(폰 ↔ 태블릿·데스크톱), lg 1024px(넓은 2단). 그 사이에서 모양이 바뀌는 곳:
  - 머리말 메뉴는 md부터, 아래 탭 막대는 md 미만에서만.
  - 동네 타일 2열 → md 3열. 동네 줄 2열 → md 4열.
  - 종류 타일은 lg 미만에서 옆으로 넘기는 한 줄(스냅), lg부터 7칸.
  - 홈 첫 구역: 폰은 면 없이, md부터 카드 면(모서리 `2xl`), lg부터 오른쪽에 "점수 읽는 법" 칸(17rem).
  - 홈 아래 두 목록: lg부터 7:5 두 단.
  - 가게 상세: md부터 두 단(5:7, 사이 40px → lg 56px), 왼쪽 점수 칸은 위에 붙는다(top 80px).
- **포털형 홈 순서:** h1 + 부제 + 검색 → 동네로 찾기(큰 타일 6개, 나머지는 줄 목록) → 종류로 찾기 → 점수 높은 가게 · 첫 평가를 기다리는 가게.
- **폰 앱 껍데기:**
  - 머리말 56px, 위에 붙는다. 폰에서 64px보다 아래로 내리면 숨고, 올리면 나온다(8px 이상 움직였을 때만). 다른 화면으로 가거나 안에 포커스가 오면 다시 보인다.
  - 아래 탭 막대 64px + 아이폰 홈 막대 영역. 홈·검색·가게 등록·내 평가(로그인 전에는 로그인). 그만큼 빈칸을 페이지 끝에 둔다.
  - 가게 상세에 "평가 남기기" 막대가 있으면 탭 막대는 숨고 그 막대가 자리를 쓴다.
  - 노치·가로 모드: `viewport-fit=cover`, 몸통과 막대에 `env(safe-area-inset-*)` 여백.
  - 앵커·포커스가 머리말과 탭 막대에 가리지 않게 `scroll-padding` 위 72px, 폰 아래 80px.
- **불러오는 중:** 홈 아래쪽은 페이지 안 Suspense 뼈대, 검색은 `loading.tsx` 뼈대. 루트와 가게 상세에는 `loading.tsx`를 두지 않는다
  (스트리밍이 시작되면 없는 가게의 404가 200으로 바뀐다).

## Elevation & Depth

그림자 없이 면의 단계로 깊이를 낸다: 바탕 → 카드(한 단계) → 누르거나 올렸을 때(한 단계 더), 그리고 1px 선.
예외는 빛 두 가지뿐이다: 버튼 윗면의 빛 줄(`keycap`)과 대화상자 뒤를 어둡게 하는 막(검정, 낮 25%·밤 60%, 아주 약한 4px 흐림). 둘 다 빛이라서 낮 테마에서도 뒤집지 않는다.

### Named Rules
**The 면 단계 Rule.** 바깥 그림자, 번쩍이는 효과, 이모지 없음. 위에 뜬 것은 한 단계 밝은(낮에는 어두운) 면과 1px 선으로 구분한다.
떠 있는 막대(머리말, 탭 막대, 평가 막대)도 흐림 효과 없이 바탕색 면 + 1px 선이다.

**The 등불 번짐 Rule.** 빛나는 것은 밤 테마의 점수 숫자뿐이다. 큰 점수는 24px, 작은 점수는 12px로 `score` 색이 살짝 번진다.

## Shapes

- 모서리는 모두 각지다 (2026-12-16 사용자 요청: 둥근 모서리가 AI가 만든 티를 낸다). 기준값 `--radius: 0` 하나로 버튼·입력·카드·타일·목록·지도·
  시트·대화창·알림이 함께 각진다. 태그·동네 칩, 분포 막대, '폐업' 표시도 각지다. 코드의 `rounded-lg` 같은 클래스는 남겨 두어
  `--radius`만 되돌리면 다시 둥글어진다 (칩·막대·표시는 `rounded-full`·`rounded`를 다시 붙여야 한다).
- 선은 언제나 1px. 동네 줄 목록은 줄마다 아래 1px 선(정류장 목록).
- 터치 영역 44px 이상: 버튼 `touch`(44px), `cta`(48px), 점수 버튼 56px, 태그·동네 칩 44px, 탭 64px, 머리말 메뉴·로고·신고 링크도 44px.
- **앱 아이콘 '시':** 밤 바탕색(`#0E121A`) 각진 네모 위에 따뜻한 흰색(`#EEE8DC`) 획 둘과 가로 막대 하나로 그린 '시'.
  `src/app/icon.svg`(탭), `apple-icon.png`(180), `public/icons/` 192·512·여백 둔 512(maskable, 글자 0.8배). 출처는 `public/icons/README.md`.

## Components

shadcn/ui(Radix)만 쓴다. 다른 UI 라이브러리를 섞지 않는다.

### Buttons
- **질감 `keycap`** (`globals.css`의 `@utility keycap`): 위에서 빛을 받은 자판 키처럼 윗면이 조금 밝고 아랫면이 조금 어둡다.
  위 가장자리에 1px 빛 줄. 주 버튼, 테두리 버튼, 고른 점수·가격대·태그 칩에 쓴다. 누르면 1px 내려간다.
- **Primary:** 글자색 면 + 바탕색 글자, `cta` 48px(폰 검색은 400px 이하에서 48px 정사각 아이콘 버튼, 글자는 화면 읽기용으로 남김).
- **Outline:** 카드 면 + 1px 선, 올리면 `accent`.
- **Hover / Focus:** 색·테두리·그림자·위치·투명도만 바뀐다(`transition-all` 쓰지 않음). 포커스는 `ring` 50% 3px 링.

### Chips
- **태그 칩:** 체크박스 칩, `full`. 최대 5개, 5개를 고르면 나머지 칩이 꺼진다.
- **동네 칩:** 카드 면 + 1px 선, 이름 옆에 13px 가게 수. 올리면 2px 뜨고 `accent`. 검색 결과가 없거나 검색어가 없을 때 가게 많은 동네 12곳.
- **폐업 칩:** 목록에서 이름 옆 작은 테두리 칩 "폐업" (색 없음).

### Cards / Containers
- **동네 타일:** 카드 면, `xl`, 1px 선. 이름 위, 큰 가게 수 + "곳" 아래, 오른쪽 화살표. 폰 최소 높이 96px, md 128px.
- **종류 타일:** 같은 모양, 이름 17px, 가게 수 18px. 빈 종류도 0곳으로 보인다.
- **동네 줄:** 면 없이 48px 줄, 이름 왼쪽·가게 수 오른쪽, 아래 1px 선. 폰에서는 "다른 동네 N곳 보기" 버튼으로 펼친다.
- **목록(가게):** 카드 면 + 1px 선, 줄 사이 1px 선. 올리면 `accent`, 가게 이름에 밑줄이 그어진다.
- **점수 읽는 법(홈, lg만):** 0~5점 문구 표. 숫자만 `score` 색 — 첫 화면에서도 "점수만 불이 켜진다"가 보이게.

### Inputs / Fields
- **검색창:** 48px, `lg`, `input` 테두리, 글자 16px(폰 확대 방지). 안내 글 "가게·동네·음식 (예: 연희동 만두)".
- **Focus:** `ring` 테두리 + 3px 링. **Error:** `destructive` 테두리와 옅은 링, 아래에 고치는 법을 적은 문구.

### Navigation
- **머리말:** 로고(18px, 번역기에 바뀌지 않게 `translate="no"`) · md부터 "가게 등록", "내 평가/로그인"(44px, 보조 글자, 현재 쪽은 글자색) · 테마 버튼.
- **아래 탭 막대(폰):** 네 칸, 아이콘 24px + 12px 글자. 꺼진 탭은 보조 글자·선 굵기 1.8, 현재 탭은 글자색·선 굵기 2.4·600. 누르면 아이콘이 0.9로 줄어든다.
- **가게 상세 도구막대:** 제목 위 "뒤로"(앱 안에서 왔으면 이전 쪽, 아니면 홈)와 "공유"(휴대폰 공유창, 없으면 링크 복사 + 알림).
- **꼬리말:** 카드 면, 내용 그대로.

### 평가와 가게 상세
| 화면 요소 | 구성 |
|---|---|
| 평가 입력 | `Dialog` 하나. 모바일(768px 미만)은 아래에서 올라오는 바텀시트, 데스크톱은 가운데 창. SPEC 예시는 Sheet였지만, 한 컴포넌트로 두 모양을 만들려고 Dialog에 모바일용 클래스를 붙였다 |
| 맛 점수 | 숫자 버튼 6개 가로 배치. 고른 것만 `score` 바탕, 나머지는 테두리만. 아래에 고른 점수의 문구를 보조 글자로 |
| 0점·5점 이유 | 점수를 고르면 그 아래 이유 묶음이 나타난다. 이유를 골라야 저장 버튼이 켜진다 |
| 선택 입력 | `Collapsible` "더 남기기 (선택)": 그 밖의 태그, 가격 대비, 재방문, 한 줄 코멘트 |
| 저장 버튼 | 모바일은 시트 아래쪽에 고정 (엄지가 닿는 곳) |
| 가게 상세의 평가 버튼 | 모바일은 화면 아래 고정 막대(바탕색 면, 탭 막대 자리), 데스크톱은 점수 카드 안 |
| 분포 | 5점→0점 여섯 줄. 막대 길이 = 전체 평가 대비 %. 화면 읽기 프로그램에는 "1점 1개 (50%)"처럼 읽힌다 |
| 위치 | 점수·태그·평가 버튼 다음. 카카오맵 지도(높이 176px, `xl`, 핀은 카카오 기본) + "카카오맵에서 보기" 밑줄 링크(새 창). 공공데이터 가게는 그 아래 13px 보조 글자로 출처 |
| 폐업 | 상세: 제목 아래 테두리 상자 "폐업한 가게입니다." (색 없이, 굵은 글자로). 평가 버튼 없음 |
| 로그인 버튼 | 각 회사의 버튼 안내를 따른다: 카카오 노랑 `#FEE500`. 낮: Google 흰 바탕+회색 테두리, Apple 검정. 밤: Google 어두운 바탕(`#131314`)+`#8E918F` 테두리, Apple 흰색. 높이 48px, 같은 너비로 세로로 쌓는다 |
| 테마 버튼 | 머리말 맨 오른쪽 44px 아이콘 버튼. 밤에는 해(이름 "낮 테마로 바꾸기"), 낮에는 달("밤 테마로 바꾸기") |
| 알림 | `sonner` 토스트, 화면 위 가운데 |
| 불러오는 중 | 뼈대 면(`muted`, 움직임 허용 시 천천히 깜빡임) + 화면 읽기용 "불러오는 중…" |

### 움직임 ("보통", 2026-12-11)
- 시간 150~250ms, 곡선 `ease-out-soft`(`cubic-bezier(0.22, 1, 0.36, 1)`, 빨리 출발해 부드럽게 멈춤). 머리말 숨김만 300ms.
- `translate`·`scale`·`opacity`·색만 움직인다.
- **`lift`:** 누를 수 있는 타일·칩. 마우스를 올리면 2px 뜨고, 누르면 0.98로 줄어든다.
- **`underline-draw`:** 가게 이름·동네 이름. 올리거나 키보드 포커스하면 밑줄이 왼쪽에서 그어진다.
- 마우스 올림 효과는 마우스가 있는 기기에서만. 움직임 줄이기 설정이면 움직임은 빠지고 색만 바뀐다.

## Do's and Don'ts

### Do:
- **Do** 점수 숫자·분포 막대·고른 점수 버튼에만 `score` 색을 쓴다.
- **Do** 낮 테마 색은 밤 색을 뒤집어 만든다. 새 색을 더하면 `tests/unit/theme.test.ts`에도 넣는다.
- **Do** 위계는 Pretendard의 크기와 굵기로만 만든다. 숫자 열은 `tabular-nums`.
- **Do** 누를 수 있는 것은 44px 이상, hover·포커스·누름에 반응하게 한다.
- **Do** 동네·종류에는 영업 중인 가게 수를 실제 데이터로 붙인다 ("숫자는 영업 중인 가게 수").

### Don't:
- **Don't** 강조색을 링크·주 버튼·포커스·선택된 탭에 쓰지 않는다.
- **Don't** 분포 막대에 판정 색(0점 빨강, 5점 초록)을 쓰지 않는다.
- **Don't** 바깥 그림자, 번쩍이는 효과, 이모지를 쓰지 않는다. 흐림은 대화상자 뒤 막에만 쓴다.
- **Don't** 흰 바탕을 기본으로 하지 않는다. 낮 테마는 크림 종이(뒤집은 값)다.
- **Don't** 레퍼런스의 사진·잡지형 콘텐츠·북마크·좋아요·강조색·세리프 대문자 글씨를 들이지 않는다.
- **Don't** 폰에서 확대를 막거나 꼬리말을 숨기지 않는다.
- **Don't** 다른 UI 라이브러리나 `transition-all`을 쓰지 않는다.

## 문구

- 제목은 이름을 댄다 (가게 이름, "내 평가", "가게 등록", "동네로 찾기").
- 버튼은 동사+대상: "평가 남기기", "평가 저장하기", "가게 등록하기", "확인했어요. 합치기", "다른 동네 N곳 보기".
- 오류는 무엇이 틀렸고 어떻게 고치는지: "주소에서 시·군·구를 찾지 못했어요. '서울 마포구 망원동 412-3'처럼 시·군·구까지 적어 주세요."
- 점수가 없으면 "아직 평가 없음". 유효 평가가 20개 미만이면 점수 옆에 개수를 같이 쓴다.
- 검색 결과가 상한(50곳)에 닿으면 그렇다고 말하고 좁히는 법을 알려 준다.
