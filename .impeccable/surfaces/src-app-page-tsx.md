---
version: 1
slug: "src-app-page-tsx"
primary_target: "src/app/page.tsx"
related_targets: ["src/app/layout.tsx","src/app/search/page.tsx","src/app/r/[slug]/restaurant-view.tsx"]
---

# Surface brief: 홈과 앱 껍데기 (2026-12-11 리디자인)

범위: `/` 홈(포털형), 모든 화면의 껍데기(머리말, 폰 아래 탭 막대, 꼬리말), 검색 빈 결과, 가게 상세 위 도구막대. 화면 종류: Operate.
사용자가 승인한 구조(2026-12-11): 포털형 홈, 아래 탭 막대, 스크롤하면 머리말 숨김, 상세 위 뒤로·공유, PWA, 동네·종류 옆 가게 수, 빈 결과 동네 추천, 움직임 "보통".
승인하지 않은 것: 검색 결과 종류 칩, 꼬리말 재구성.

## Direction contract

THESIS: 검색 포털. 첫 화면은 검색이 주인공이고 그 아래에서 곧바로 "동네로 찾기·종류로 찾기"가 실제 가게 수와 함께 펼쳐진다. 문구 한 줄짜리 소개 + 목록 두 개뿐인 좁은 한 단 페이지를 거부한다.

OWN-WORLD: 퇴근길 밤거리. 남색 검은 하늘 바탕(#0E121A), 한 단계 밝은 카드 면, 1px 선, 따뜻한 흰 글자, 점수만 호박색 LED(낮 테마는 뒤집은 값). 버튼은 keycap 질감. Pretendard 한 가족. 사진 없음: 타일은 글자와 숫자로만 선다.

STORY: 처음 온 사람은 "마포구 가게 N곳을 맛 점수로 찾는 곳"임을 알고, 검색하거나 동네·종류를 눌러 목록으로 간다. 점수 높은 가게와 첫 평가를 기다리는 가게를 보고 가게 상세로 간다.

FIRST VIEWPORT: 1440: 머리말(로고, 가게 등록, 로그인/내 평가, 테마) → 카드 면 위 h1 한 줄 + 부제 + 검색창(넓게, 48px) → 그 아래 "동네로 찾기" 3열 타일 6개(동네 이름 + 가게 수, 숫자 굵게·tabular). 390: 머리말 → h1 → 검색 → 동네 타일 2열이 접힘 위에서 시작, 화면 아래 탭 막대(홈·검색·가게 등록·내 평가). 주 행동은 검색 버튼.

FORM: 포털형(구조 후보 7개 중 3번, 주사위가 앞세운 안을 사용자가 고름). seed:c2f20fa8e0650743. 신호 동작: 점수만 불이 켜진다 (밤 테마 점수 숫자의 LED 번짐, 나머지는 조용한 면). 동네 목록은 노선도 정류장처럼 이름 + 숫자가 같은 줄 리듬으로 읽힌다.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
