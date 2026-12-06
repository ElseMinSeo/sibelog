// 서비스 이름. 지금은 임시 이름이다. 정해지면 여기만 바꾼다.
export const SITE_NAME = "시베로그"
export const SITE_DESCRIPTION = "맛 하나만 0~5점으로 매기는 식당 평가. 점수 분포를 그대로 보여 줍니다."

/** 식당·사용자 연락 창구 (SPEC §11). 비어 있으면 화면에서 숨긴다. */
export const CONTACT_EMAIL = process.env.NEXT_PUBLIC_CONTACT_EMAIL ?? ""

/** 카카오맵 JavaScript 키 (가게 위치 지도). 비어 있으면 지도 없이 '카카오맵에서 보기' 링크만. */
export const KAKAO_MAP_KEY = process.env.NEXT_PUBLIC_KAKAO_MAP_KEY ?? ""

/** 공공데이터로 들어온 가게의 출처 표시 (공공누리 출처 표시, SPEC §7-1). */
export const PUBLIC_DATA_CREDIT = "가게 정보: 공공데이터포털 「전국일반음식점표준데이터」(행정안전부·식약처)"
