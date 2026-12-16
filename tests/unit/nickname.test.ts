import { describe, expect, it } from "vitest"
import { checkNickname, nextNicknameChange } from "@/lib/nickname"

describe("checkNickname", () => {
  it("받는 이름: 한글·영문·숫자·밑줄 2~12자, 앞뒤 공백은 뺀다", () => {
    expect(checkNickname("  만두러버_92 ")).toEqual({ ok: true, value: "만두러버_92" })
    expect(checkNickname("ab")).toEqual({ ok: true, value: "ab" })
    expect(checkNickname("가".repeat(12))).toMatchObject({ ok: true })
  })

  it("길이가 맞지 않으면 막는다", () => {
    expect(checkNickname("가")).toMatchObject({ ok: false, error: "닉네임은 2~12자로 적어 주세요." })
    expect(checkNickname("가".repeat(13))).toMatchObject({ ok: false })
    expect(checkNickname(null)).toMatchObject({ ok: false })
  })

  it("띄어쓰기, 기호, 자음만은 막는다", () => {
    for (const bad of ["만두 러버", "만두!", "ㅋㅋㅋ", "<b>hi</b>"]) {
      expect(checkNickname(bad)).toMatchObject({ ok: false, error: "한글, 영문, 숫자, 밑줄(_)만 쓸 수 있어요." })
    }
  })

  it("운영자로 보일 이름과 자동 닉네임 꼴은 막는다 (대소문자 상관없이)", () => {
    for (const bad of ["운영자", "진짜관리자", "시베로그팀", "ADMIN_kim"]) {
      expect(checkNickname(bad)).toMatchObject({ ok: false, error: "운영자로 보일 수 있는 이름은 쓸 수 없어요." })
    }
    expect(checkNickname("평가자_abc")).toMatchObject({ ok: false, error: "'평가자'로 시작하는 이름은 자동 닉네임이라 쓸 수 없어요." })
  })

  it("조합형으로 들어온 한글도 받는다 (NFC로 맞춤)", () => {
    expect(checkNickname("만두".normalize("NFD"))).toEqual({ ok: true, value: "만두" })
  })
})

describe("nextNicknameChange", () => {
  const now = new Date("2026-12-16T00:00:00Z")
  it("바꾼 적이 없거나 30일이 지났으면 null", () => {
    expect(nextNicknameChange(null, now)).toBeNull()
    expect(nextNicknameChange("2026-11-16T00:00:00Z", now)).toBeNull()
  })
  it("30일이 안 지났으면 다시 바꿀 수 있는 때", () => {
    expect(nextNicknameChange("2026-12-01T00:00:00Z", now)?.toISOString()).toBe("2026-12-31T00:00:00.000Z")
  })
})
