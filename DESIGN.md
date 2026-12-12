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
  sm: "7.2px"
  md: "9.6px"
  lg: "12px"
  xl: "16.8px"
  2xl: "21.6px"
  full: "9999px"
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

<!-- impeccable:design-map -->
Name: 시베로그
Colors: primary: night-score #F4B04F; neutral: night-background #0E121A; error: night-destructive #FF8B7B; primary: day-score #0B4FB0; neutral: night-foreground #EEE8DC; neutral: night-card #161B25 (+14 more in the sidecar)
Fonts: Pretendard Variable (display, score, headline, title, body, body-sm, meta, tab-label)
Type sizes: display 38px, score 40px, headline 28px, title 20px, body 16px, body-sm 15px, meta 13px, tab-label 12px
Spacing: unit 4px, gutter 16px, gutter-md 24px, section 48px, section-md 64px, container 1152px, touch 44px, cta 48px, header 56px, tabbar 64px
Radius: sm 7.2px, md 9.6px, lg 12px, xl 16.8px, 2xl 21.6px, full 9999px
North Star: "퇴근길 정류장의 행선지 판"
Rules:
- The 한 등불 Rule. 강조색은 하나, 점수에만 쓴다.
- The 한 색 막대 Rule. 분포 막대 여섯 줄은 전부 같은 `score` 색.
- The 뒤집기 Rule. 낮 테마의 모든 색은 밤 색의 R·G·B를 각각 255에서 뺀 값이다.
- The 한글 줄 Rule. `body`는 `word-break: keep-all; line-height: 1.6; letter-spacing: -0.01em` (SPEC §9 필수).
- The 숫자 칸 Rule. 점수, 개수, 가게 수처럼 숫자가 세로로 겹쳐 읽히는 곳은 `tabular-nums`.
- The 면 단계 Rule. 바깥 그림자, 번쩍이는 효과, 이모지 없음.
- The 등불 번짐 Rule. 빛나는 것은 밤 테마의 점수 숫자뿐이다.
Don't:
- Don't 강조색을 링크·주 버튼·포커스·선택된 탭에 쓰지 않는다.
- Don't 분포 막대에 판정 색(0점 빨강, 5점 초록)을 쓰지 않는다.
- Don't 바깥 그림자, 번쩍이는 효과, 이모지를 쓰지 않는다.
- Don't 흰 바탕을 기본으로 하지 않는다.
- Don't 레퍼런스의 사진·잡지형 콘텐츠·북마크·좋아요·강조색·세리프 대문자 글씨를 들이지 않는다.
- Don't 폰에서 확대를 막거나 꼬리말을 숨기지 않는다.
- Don't 다른 UI 라이브러리나 `transition-all`을 쓰지 않는다.
Do:
- Do 점수 숫자·분포 막대·고른 점수 버튼에만 `score` 색을 쓴다.
- Do 낮 테마 색은 밤 색을 뒤집어 만든다.
- Do 위계는 Pretendard의 크기와 굵기로만 만든다.
- Do 누를 수 있는 것은 44px 이상, hover·포커스·누름에 반응하게 한다.
- (+1 more)
Components (12): Buttons, Chips, Navigation, 평가와 가게 상세, 움직임 ("보통", 2026-12-11), 주 버튼, 테두리 버튼, 검색창, 동네 타일, 동네 칩, 점수와 분포, 아래 탭 막대
Map: docs/SPEC.md
Map: src/app/globals.css
Map: .impeccable/design.json
Map: tests/unit/theme.test.ts
Map: src/app/icon.svg
Map: public/icons/
Map: public/icons/README.md
Full: .impeccable/design-full.md (read a section when you need its detail)
