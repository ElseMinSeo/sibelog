/** 가게 주소의 앞 숫자 id. 이름 부분은 바뀔 수 있어서 믿지 않는다 (SPEC §7). */
export function parseSlugId(slug: string): number | null {
  const m = /^(\d{1,15})(?:-|$)/.exec(slug)
  if (!m) return null
  const id = Number(m[1])
  return Number.isSafeInteger(id) && id > 0 ? id : null
}

export function restaurantPath(slug: string, sub?: "review"): string {
  return `/r/${encodeURIComponent(slug)}${sub ? `/${sub}` : ""}`
}

export function safeDecode(s: string): string {
  try {
    return decodeURIComponent(s)
  } catch {
    return s
  }
}

/** 로그인 뒤 돌아갈 곳. 우리 사이트 안의 경로만 허용한다 (다른 사이트로 보내는 공격 막기). */
export function safeNextPath(next: string | null | undefined): string {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return "/"
  // 이동 주소(헤더)에는 ASCII만 들어간다. 한글·빈칸만 인코딩하고 이미 인코딩된 %XX는 그대로 둔다.
  return next.replace(/[^\x21-\x7E]/gu, (c) => encodeURIComponent(c))
}

/** 운영자 화면: "42", "/r/42-…", "https://…/r/42-…/review" 어느 것이든 가게 id로. */
export function parseRestaurantRef(text: string): number | null {
  const t = text.trim()
  if (/^\d+$/.test(t)) return parseSlugId(t)
  const m = /\/r\/([^/?#]+)/.exec(t)
  return m ? parseSlugId(safeDecode(m[1])) : null
}

/**
 * 카카오맵에서 보기. 좌표가 있으면 그 자리에 핀, 없으면 주소 검색.
 * 카카오 장소 검색 결과는 DB에 저장하지 않는다 (SPEC §7-1). 링크만 건넨다.
 */
export function kakaoMapUrl(r: { name: string; address: string; lat: number | null; lng: number | null }): string {
  if (r.lat !== null && r.lng !== null) {
    return `https://map.kakao.com/link/map/${encodeURIComponent(r.name.replace(/,/g, " "))},${r.lat},${r.lng}`
  }
  return `https://map.kakao.com/link/search/${encodeURIComponent(r.address)}`
}
