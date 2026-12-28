import { describe, expect, it } from "vitest"
import { checkCode, checkEmail, checkPassword, mailLimitText } from "@/lib/email-auth"

describe("이메일 가입 입력 규칙", () => {
  it("이메일은 빈칸을 떼고 소문자로 맞춘다", () => {
    expect(checkEmail("  Mandu@Example.COM ")).toEqual({ ok: true, value: "mandu@example.com" })
    for (const bad of ["", "mandu", "mandu@", "a b@example.com", null, `${"a".repeat(250)}@example.com`]) expect(checkEmail(bad)).toMatchObject({ ok: false })
  })

  it("비밀번호는 8자부터 72바이트까지. 빈칸도 그대로 둔다", () => {
    expect(checkPassword("1234567")).toMatchObject({ ok: false })
    expect(checkPassword(" pass wd ")).toEqual({ ok: true, value: " pass wd " })
    expect(checkPassword("a".repeat(72))).toMatchObject({ ok: true })
    expect(checkPassword("a".repeat(73))).toMatchObject({ ok: false })
    expect(checkPassword("가".repeat(24))).toMatchObject({ ok: true })
    expect(checkPassword("가".repeat(25))).toMatchObject({ ok: false })
    expect(checkPassword(null)).toMatchObject({ ok: false })
  })

  it("메일이 막혔을 때, 방금 보낸 것과 시간당 한도를 다 쓴 것을 다르게 알려 준다", () => {
    expect(mailLimitText("For security purposes, you can only request this after 4 seconds.")).toContain("1분 뒤")
    expect(mailLimitText("email rate limit exceeded")).toContain("한 시간쯤 뒤")
  })

  it("번호는 숫자 6~10자리 (Supabase 설정에 따라 다르다). 섞인 빈칸은 뺀다", () => {
    expect(checkCode(" 123 456 ")).toEqual({ ok: true, value: "123456" })
    expect(checkCode("12345678")).toEqual({ ok: true, value: "12345678" })
    for (const bad of ["12345", "12345678901", "12345a", "", null]) expect(checkCode(bad)).toMatchObject({ ok: false })
  })
})
