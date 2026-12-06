// 공공데이터 가게 가져오기 설정 (SPEC §7-1).
// scripts/import-public-data.ts 가 node로 바로 읽는다. 그래서 이 파일과 src/lib/publicdata/ 는
// "@/" 대신 상대 경로 + .ts 확장자로 가져온다.

/**
 * 공공데이터 좌표계 EPSG:5174 (Korean 1985 / Modified Central Belt, 베셀 타원체).
 * towgs84 7변수가 없으면 WGS84와 수백 m 어긋난다. EPSG 공식 변환과 0.1m 안에서 맞춘 값.
 */
export const PUBLIC_DATA_CRS =
  "+proj=tmerc +lat_0=38 +lon_0=127.0028902777778 +k=1 +x_0=200000 +y_0=500000 +ellps=bessel +units=m +no_defs " +
  "+towgs84=-115.80,474.99,674.11,1.16,-2.31,-1.63,6.43"

/** 한국 범위. 이 밖 좌표는 변환이 틀린 것이라 버린다. DB 제약(restaurants_lat_lng)과 같아야 한다. */
export const KOREA_BOUNDS = { latMin: 32.5, latMax: 39, lngMin: 124, lngMax: 132 } as const

/** 한 번에 DB로 보내는 줄 수. */
export const IMPORT_BATCH_SIZE = 1000

/**
 * 업태구분명 → 우리 분류 이름 (띄어쓰기는 무시하고 비교). 초안.
 * 여기 없는 업태(기타, 뷔페식, 술집, 출장조리 등)는 새로 넣지 않는다. 가져오기 결과에 개수가 나오니
 * 보고 필요하면 더한다. 분류 이름이 DB에 없으면 가져오기가 시작 전에 멈춘다.
 */
export const BUSINESS_TYPE_CATEGORY: Readonly<Record<string, string>> = {
  한식: "한식",
  중국식: "중식",
  일식: "일식",
  경양식: "양식",
  패밀리레스토랑: "양식",
  패밀리레스트랑: "양식", // 원자료에 이 철자로도 나온다
  분식: "분식",
  "김밥(도시락)": "김밥",
  냉면집: "냉면·국수",
  "탕류(보신용)": "국밥·탕",
  "식육(숯불구이)": "고기구이",
  회집: "해산물",
  횟집: "해산물",
  복어취급: "해산물",
  "호프/통닭": "치킨",
  "통닭(치킨)": "치킨",
  패스트푸드: "버거",
  "외국음식전문점(인도,태국등)": "아시아",
  까페: "카페·디저트",
  카페: "카페·디저트",
}
