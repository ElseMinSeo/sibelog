import { describe, expect, it } from "vitest"
import { contentSecurityPolicy, createNonce } from "@/lib/csp"

const directive = (csp: string, name: string) => csp.split("; ").find((d) => d.split(" ")[0] === name)

describe("콘텐츠 보안 정책 (CSP)", () => {
  const base = { nonce: "abc", supabaseUrl: "https://xyz.supabase.co/rest/v1", styleHashes: "'sha256-AAA='" }

  it("스크립트는 nonce와 그것이 불러온 것만 (인라인·eval 없음)", () => {
    const script = directive(contentSecurityPolicy(base), "script-src")
    expect(script).toContain("'nonce-abc'")
    expect(script).toContain("'strict-dynamic'")
    expect(script).not.toContain("'unsafe-inline'")
    expect(script).not.toContain("'unsafe-eval'")
  })

  it("<style>은 nonce·해시만, style 속성은 허용", () => {
    const csp = contentSecurityPolicy(base)
    expect(directive(csp, "style-src")).toBe("style-src 'self' 'nonce-abc' 'sha256-AAA='")
    expect(directive(csp, "style-src-attr")).toBe("style-src-attr 'unsafe-inline'")
  })

  it("다른 사이트의 틀에 들어가지 않고, 플러그인·base 바꾸기를 막는다", () => {
    const csp = contentSecurityPolicy(base)
    expect(directive(csp, "frame-ancestors")).toBe("frame-ancestors 'none'")
    expect(directive(csp, "object-src")).toBe("object-src 'none'")
    expect(directive(csp, "base-uri")).toBe("base-uri 'self'")
  })

  it("Supabase는 주소의 origin만 넣는다 (영수증 사진, 로그인 넘김)", () => {
    const csp = contentSecurityPolicy(base)
    expect(directive(csp, "img-src")).toContain(" https://xyz.supabase.co ")
    expect(directive(csp, "form-action")).toContain("'self' https://xyz.supabase.co https://kauth.kakao.com")
  })

  it("Supabase 주소가 없거나 깨져도 빈 칸을 남기지 않는다", () => {
    for (const supabaseUrl of [undefined, "not a url"]) {
      const csp = contentSecurityPolicy({ ...base, supabaseUrl, styleHashes: undefined })
      expect(csp).not.toMatch(/ {2}|; ;| ;/)
      expect(directive(csp, "style-src")).toBe("style-src 'self' 'nonce-abc'")
    }
  })

  it("https 요청에서만 http 주소를 https로 올린다", () => {
    expect(contentSecurityPolicy(base)).not.toContain("upgrade-insecure-requests")
    expect(contentSecurityPolicy({ ...base, https: true })).toMatch(/; upgrade-insecure-requests$/)
  })

  it("개발 서버에서는 eval과 인라인 스타일을 허용한다", () => {
    const csp = contentSecurityPolicy({ ...base, dev: true })
    expect(directive(csp, "script-src")).toContain("'unsafe-eval'")
    expect(directive(csp, "style-src")).toBe("style-src 'self' 'unsafe-inline'")
  })

  it("nonce는 요청마다 다르고 base64 16바이트", () => {
    const a = createNonce()
    expect(a).toMatch(/^[A-Za-z0-9+/]{22}==$/)
    expect(createNonce()).not.toBe(a)
  })
})
