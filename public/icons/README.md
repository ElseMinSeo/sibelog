# 앱 아이콘

모두 직접 그린 '시' 글자 마크에서 만든 것이다 (외부 그림·글꼴 없음).

| 파일 | 크기 | 쓰임 | 만든 방법 |
|---|---|---|---|
| `src/app/icon.svg` | 벡터 | 브라우저 탭 아이콘, 원본 그림 | 손으로 쓴 SVG (선 두 개 + 막대 하나) |
| `src/app/apple-icon.png` | 180 | 아이폰 홈 화면 | 원본에서 둥근 모서리를 뺀 SVG를 Playwright로 찍음 |
| `icon-192.png`, `icon-512.png` | 192, 512 | 안드로이드 홈 화면 (any) | 원본 SVG를 Playwright로 찍음 |
| `icon-maskable-512.png` | 512 | 안드로이드 모양 맞춤 (maskable) | 바탕을 꽉 채우고 글자를 0.8배로 줄여 찍음 |

색: 밤 바탕 `#0E121A`, 글자 `#EEE8DC` (globals.css 의 밤 테마와 같다). 원본을 고치면 PNG를 다시 찍는다.
