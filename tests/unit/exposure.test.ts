// @vitest-environment node
import { describe, expect, it } from "vitest"
import { type Exposure, exposureOf, exposureQuotas, isExposure, pickByExposure } from "@/lib/exposure"

// 밤·낮 테마별 분류 노출 (src/lib/exposure.ts)

describe("exposureQuotas", () => {
  it("단계의 무게(0·1·3·9)에 비례해 나누고, 합은 늘 n", () => {
    expect(exposureQuotas([3, 2, 1], 10)).toEqual([7, 2, 1])
    expect(exposureQuotas([2, 2], 10)).toEqual([5, 5])
    expect(exposureQuotas([2, 2, 2], 10)).toEqual([4, 3, 3]) // 나머지가 같으면 앞쪽부터
    for (const levels of [[3, 1, 1, 1, 1, 1, 2, 1], [1], [3, 3, 0, 2], [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1]] as Exposure[][]) {
      expect(exposureQuotas(levels, 10).reduce((a, b) => a + b, 0)).toBe(10)
    }
  })

  it("빼기는 0자리, 모두 빼기거나 n이 0이면 모두 0", () => {
    expect(exposureQuotas([0, 2], 6)).toEqual([0, 6])
    expect(exposureQuotas([0, 0], 6)).toEqual([0, 0])
    expect(exposureQuotas([2, 2], 0)).toEqual([0, 0])
  })

  it("처음 값이면 밤 10자리 중 주점·바가 절반", () => {
    // 한식 보통, 중식·일식·양식·아시아·분식 적게, 카페 적게, 주점·바 많이
    const night: Exposure[] = [2, 1, 1, 1, 1, 1, 1, 3]
    expect(exposureQuotas(night, 10).at(-1)).toBe(5)
  })
})

describe("pickByExposure", () => {
  type Row = { id: string; cat: number }
  const rows = (spec: string): Row[] => spec.split(" ").map((id) => ({ id, cat: Number(id[0]) })) // "1a" → 분류 1
  const ids = (r: Row[]) => r.map((x) => x.id).join(" ")
  const pick = (items: Row[], levels: Record<number, Exposure>, n: number) =>
    ids(pickByExposure(items, (r) => r.cat, (g) => levels[g] ?? 2, n))

  it("몫만큼 분류마다 앞쪽 후보를 넣고, 원래 순서 그대로 돌려준다", () => {
    const items = rows("1a 1b 1c 1d 2a 2b 2c 2d 1e 2e")
    expect(pick(items, { 1: 3, 2: 2 }, 4)).toBe("1a 1b 1c 2a")
    expect(pick(items, { 1: 2, 2: 3 }, 4)).toBe("1a 2a 2b 2c")
  })

  it("후보가 모자란 분류의 자리는 남은 후보로 순서대로 채운다", () => {
    expect(pick(rows("1a 2a 2b 2c 2d"), { 1: 3, 2: 1 }, 4)).toBe("1a 2a 2b 2c")
  })

  it("빼기 분류는 자리가 남아도 넣지 않는다", () => {
    expect(pick(rows("1a 2a 2b"), { 1: 0, 2: 2 }, 3)).toBe("2a 2b")
    expect(pick(rows("1a 1b"), { 1: 0 }, 3)).toBe("")
  })

  it("후보가 없는 분류 때문에 자리가 비지 않는다 (몫은 후보가 있는 분류끼리)", () => {
    expect(pick(rows("1a 1b 1c"), { 1: 1, 2: 3, 3: 3 }, 3)).toBe("1a 1b 1c")
  })

  it("빈 후보, 0자리", () => {
    expect(pick([], { 1: 2 }, 5)).toBe("")
    expect(pick(rows("1a"), { 1: 2 }, 0)).toBe("")
  })
})

describe("exposureOf · isExposure", () => {
  it("테마에 맞는 칸을 읽고, 이상한 값이면 보통", () => {
    expect(exposureOf({ day_exposure: 3, night_exposure: 1 }, "day")).toBe(3)
    expect(exposureOf({ day_exposure: 3, night_exposure: 1 }, "night")).toBe(1)
    expect(exposureOf({ day_exposure: 7, night_exposure: -1 }, "day")).toBe(2)
    expect([0, 1, 2, 3, 4, "2", null].map(isExposure)).toEqual([true, true, true, true, false, false, false])
  })
})
