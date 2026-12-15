import { describe, expect, it } from "vitest"
import { pagesParam } from "@/lib/paging"

describe("pagesParam: 주소의 '더 보기' 횟수", () => {
  it("없거나 이상하면 1", () => {
    for (const v of [undefined, "", "0", "-3", "abc", "1.5", ["2", "3"], "1e3"]) expect(pagesParam(v, 20)).toBe(1)
  })
  it("숫자면 그대로, 최대를 넘으면 최대", () => {
    expect(pagesParam("2", 20)).toBe(2)
    expect(pagesParam("20", 20)).toBe(20)
    expect(pagesParam("999999999999", 20)).toBe(20)
  })
})
