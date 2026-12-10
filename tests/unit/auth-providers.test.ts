import { describe, expect, it } from "vitest"
import { demoLoginEnabled, enabledProviders, isLoginProvider, LOGIN_PROVIDERS } from "@/lib/auth-providers"

describe("로그인 방법", () => {
  it("카카오, 구글, 애플 순서로 보여 준다", () => {
    expect(LOGIN_PROVIDERS.map((p) => p.id)).toEqual(["kakao", "google", "apple"])
  })

  it("Supabase 설정에서 켜진 것만 고른다", () => {
    expect(enabledProviders({ external: { kakao: true, google: false, apple: true, github: true } })).toEqual(["kakao", "apple"])
  })

  it("모두 꺼져 있으면 빈 목록", () => {
    expect(enabledProviders({ external: { kakao: false, google: false, apple: false } })).toEqual([])
  })

  it("설정을 못 읽었으면 전부 보여 준다 (로그인 자체를 막지 않게)", () => {
    expect(enabledProviders(null)).toEqual(["kakao", "google", "apple"])
    expect(enabledProviders({})).toEqual(["kakao", "google", "apple"])
    expect(enabledProviders("oops")).toEqual(["kakao", "google", "apple"])
  })

  it("폼에서 온 값은 목록에 있는 것만 받는다", () => {
    expect(isLoginProvider("google")).toBe(true)
    expect(isLoginProvider("github")).toBe(false)
    expect(isLoginProvider(null)).toBe(false)
  })
})

describe("데모 체험 로그인", () => {
  it("DEMO_LOGIN=1 일 때만 켜진다", () => {
    expect(demoLoginEnabled({ DEMO_LOGIN: "1" })).toBe(true)
    expect(demoLoginEnabled({})).toBe(false)
    expect(demoLoginEnabled({ DEMO_LOGIN: "true" })).toBe(false)
    expect(demoLoginEnabled({ DEMO_LOGIN: "0" })).toBe(false)
  })
})
