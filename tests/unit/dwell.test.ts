import { describe, expect, it } from "vitest"
import { readDwellMs, signDwellToken } from "@/lib/rating/dwell"

const SECRET = "test-secret"
const USER = "11111111-1111-1111-1111-111111111111"

describe("체류 시간 토큰", () => {
  it("평가 화면을 연 시각부터 저장한 시각까지 잰다", () => {
    const token = signDwellToken(SECRET, USER, 7, 1_000_000)
    expect(readDwellMs(SECRET, token, USER, 7, 1_004_500)).toBe(4500)
  })

  it("시각을 고친 토큰은 0으로 친다 (무효가 된다)", () => {
    const token = signDwellToken(SECRET, USER, 7, 1_000_000)
    const [, sig] = token.split(".")
    expect(readDwellMs(SECRET, `1.${sig}`, USER, 7, 1_004_500)).toBe(0)
  })

  it("다른 가게나 다른 사람의 토큰은 0", () => {
    const token = signDwellToken(SECRET, USER, 7, 1_000_000)
    expect(readDwellMs(SECRET, token, USER, 8, 1_004_500)).toBe(0)
    expect(readDwellMs(SECRET, token, "22222222-2222-2222-2222-222222222222", 7, 1_004_500)).toBe(0)
  })

  it("비어 있거나 모양이 틀린 토큰, 다른 비밀키로 만든 토큰은 0", () => {
    expect(readDwellMs(SECRET, "", USER, 7, 1)).toBe(0)
    expect(readDwellMs(SECRET, "abc", USER, 7, 1)).toBe(0)
    expect(readDwellMs(SECRET, signDwellToken("other", USER, 7, 0), USER, 7, 5000)).toBe(0)
  })

  it("미래 시각이면 0, 아주 오래 열어 두었으면 DB int 범위 안으로 자른다", () => {
    expect(readDwellMs(SECRET, signDwellToken(SECRET, USER, 7, 9000), USER, 7, 5000)).toBe(0)
    const old = signDwellToken(SECRET, USER, 7, 0)
    expect(readDwellMs(SECRET, old, USER, 7, 10 ** 13)).toBe(2_147_483_647)
  })
})
