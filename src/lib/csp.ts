// 콘텐츠 보안 정책(CSP). 페이지 요청마다 새 nonce로 만든다 (src/proxy.ts).
// 정적 파일(public/offline.html)과 proxy를 거치지 않는 경로의 정책은 next.config.ts에 있다.

/** 카카오 지도 SDK (restaurant-map.tsx). 스크립트 주소는 'strict-dynamic'을 모르는 옛 브라우저용이다. */
const KAKAO_MAP_SCRIPTS = ["https://dapi.kakao.com", "https://t1.daumcdn.net"]
/** 카카오 지도 바둑판 그림·표시 그림 */
const KAKAO_MAP_IMAGES = ["https://*.daumcdn.net", "https://*.kakaocdn.net"]
/**
 * 로그인 버튼(signIn)은 화면 스크립트가 뜨기 전에 눌리면 진짜 폼 전송이 되고,
 * 그 응답이 Supabase → 카카오·구글·애플 로그인 화면으로 이어서 넘긴다. form-action은 그 넘김에도 걸린다.
 */
const OAUTH_PAGES = ["https://kauth.kakao.com", "https://accounts.kakao.com", "https://accounts.google.com", "https://appleid.apple.com"]

export type CspOptions = {
  nonce: string
  /** next dev: React가 eval을 쓰고, 개발 서버가 넣는 <style>에는 nonce가 없다 */
  dev?: boolean
  /** https로 받은 요청이면 페이지 안의 http 주소를 https로 올려 받는다 */
  https?: boolean
  /** Supabase 주소. 영수증 사진(서명 주소)과 로그인 넘김에 쓴다 */
  supabaseUrl?: string
  /** nonce 없이 <style>을 넣는 라이브러리의 'sha256-…' 목록 (next.config.ts가 빌드 때 계산한다) */
  styleHashes?: string
}

/** 요청마다 새로 만드는 nonce. 맞히지 못하게 128비트 난수를 쓴다. */
export function createNonce() {
  return btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(16))))
}

function originOf(url: string | undefined) {
  try {
    return url ? new URL(url).origin : ""
  } catch {
    return ""
  }
}

/**
 * - 스크립트: nonce가 붙은 것과 그것이 불러온 것만 ('strict-dynamic'). Next.js가 자기 스크립트에 nonce를 붙이고,
 *   카카오 지도 SDK는 next/script가 넣으므로 따라서 허용된다. 인라인 스크립트·eval은 막힌다.
 * - 스타일: <style>은 nonce나 해시가 있어야 한다. style="" 속성은 허용한다 (점수 막대 너비, Radix, 카카오 지도).
 * - 다른 사이트가 이 페이지를 틀(iframe)에 넣지 못한다 (frame-ancestors).
 */
export function contentSecurityPolicy({ nonce, dev = false, https = false, supabaseUrl, styleHashes = "" }: CspOptions) {
  const supabase = originOf(supabaseUrl)
  const directives: string[][] = [
    ["default-src", "'self'"],
    ["script-src", "'self'", `'nonce-${nonce}'`, "'strict-dynamic'", ...KAKAO_MAP_SCRIPTS, ...(dev ? ["'unsafe-eval'"] : [])],
    dev ? ["style-src", "'self'", "'unsafe-inline'"] : ["style-src", "'self'", `'nonce-${nonce}'`, ...styleHashes.split(/\s+/)],
    ["style-src-attr", "'unsafe-inline'"],
    ["img-src", "'self'", "data:", "blob:", supabase, ...KAKAO_MAP_IMAGES],
    ["font-src", "'self'"],
    ["connect-src", "'self'"],
    ["worker-src", "'self'"],
    ["object-src", "'none'"],
    ["base-uri", "'self'"],
    ["form-action", "'self'", supabase, ...OAUTH_PAGES],
    ["frame-ancestors", "'none'"],
    ...(https ? [["upgrade-insecure-requests"]] : []),
  ]
  return directives.map((d) => d.filter(Boolean).join(" ")).join("; ")
}
