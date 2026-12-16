import { describe, expect, it } from "vitest"
import { franchiseName } from "@/lib/franchise"

describe("franchiseName", () => {
  it("브랜드 뒤에 지점을 붙인다", () => {
    expect(franchiseName(" 교촌치킨 ", " 망원점 ")).toEqual({ brand: "교촌치킨", name: "교촌치킨 망원점" })
  })

  it("브랜드 칸에 지점까지 적었으면 한 번만 붙인다", () => {
    expect(franchiseName("교촌치킨 망원점", "망원점")).toEqual({ brand: "교촌치킨", name: "교촌치킨 망원점" })
    expect(franchiseName("교촌치킨망원점", "망원점")).toEqual({ brand: "교촌치킨", name: "교촌치킨 망원점" })
  })

  it("브랜드와 지점이 같으면 그대로 붙인다", () => {
    expect(franchiseName("망원점", "망원점")).toEqual({ brand: "망원점", name: "망원점 망원점" })
  })
})
