// 주소 → 시·군·구(district)와 동(region).
// district는 중복 검사와 검색에, region은 가게 주소(슬러그)와 페이지 제목에 쓴다.
// shortcut: 글자 규칙으로만 나눈다. 카카오 주소 검색을 붙이면 그 결과로 바꾼다.

const SIDO = ["서울", "부산", "대구", "인천", "광주", "대전", "울산", "세종", "경기", "강원", "충북", "충남", "충청", "전북", "전남", "전라", "경북", "경남", "경상", "제주"]

function sidoShort(token: string): string | null {
  const hit = SIDO.find((s) => token.startsWith(s))
  if (!hit) return null
  // "서울", "서울특별시", "경기도", "충청북도"처럼 시·도 이름만 허용한다 ("광주시"는 시·도로 본다)
  if (token.length === hit.length || /(특별시|광역시|특별자치시|특별자치도|도|시)$/.test(token)) return hit
  return null
}

const DISTRICT = /^[가-힣]+(시|군|구)$/
const REGION = /^[가-힣][가-힣0-9]*(동|읍|면|가)$/ // "101동"(아파트 동 번호)은 빼려고 한글로 시작
const ROAD = /(로|길)\d*$/

export function parseAddress(address: string): { district: string; region: string } | null {
  const text = address.trim()
  if (!text) return null

  // 도로명 주소 뒤의 "(망원동)" 또는 "(망원동, 망원빌딩)"
  const paren = text.match(/\(([^)]*)\)/)?.[1]?.split(",")[0]?.trim()
  const tokens = text.replace(/\([^)]*\)/g, " ").split(/\s+/).filter(Boolean)

  let i = 0
  const sido = tokens[0] ? sidoShort(tokens[0]) : null
  if (sido) i = 1

  const districts: string[] = []
  while (i < tokens.length && districts.length < 2 && DISTRICT.test(tokens[i]) && !ROAD.test(tokens[i])) {
    districts.push(tokens[i])
    i += 1
  }

  let district = districts.join(" ")
  if (!district) {
    if (sido !== "세종") return null
    district = "세종"
  }

  const fromParen = paren && REGION.test(paren) ? paren : null
  const fromTokens = tokens.slice(i).find((t) => REGION.test(t) && !ROAD.test(t))
  const region = fromParen ?? fromTokens ?? districts.at(-1) ?? district
  return { district, region }
}
