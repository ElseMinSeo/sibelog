import { describe, expect, it } from "vitest"
import { DUPLICATE_NAME_SIMILARITY } from "@/config/rating"
import { findDuplicates, nameSimilarity, normalizeName } from "@/lib/rating/duplicate"

describe("가게 이름 비교 (띄어쓰기·괄호 무시)", () => {
  it("띄어쓰기, 괄호와 그 안의 글, 기호, 대소문자를 뺀다", () => {
    expect(normalizeName(" 할매 국밥(본점) ")).toBe("할매국밥")
    expect(normalizeName("BURGER & Co.")).toBe("burgerco")
    expect(normalizeName("[연희] 손만두")).toBe("손만두")
  })

  it("같은 이름의 다른 표기는 1", () => {
    expect(nameSimilarity("할매국밥", "할매 국밥 (본점)")).toBe(1)
  })

  it("한쪽이 다른 쪽을 품으면 중복 후보로 본다", () => {
    expect(nameSimilarity("손만두", "연희 손만두")).toBeGreaterThanOrEqual(DUPLICATE_NAME_SIMILARITY)
  })

  it("한 글자만 다른 이름은 중복 후보", () => {
    expect(nameSimilarity("연희손만두", "연희손만둣")).toBeGreaterThanOrEqual(DUPLICATE_NAME_SIMILARITY)
  })

  it("음식 종류만 같은 다른 가게는 중복이 아니다", () => {
    expect(nameSimilarity("할매국밥", "옛날순대국밥")).toBeLessThan(DUPLICATE_NAME_SIMILARITY)
    expect(nameSimilarity("국밥", "만두")).toBe(0)
  })

  it("한 글자 이름은 포함만으로 중복이라 하지 않는다", () => {
    expect(nameSimilarity("집", "할매집")).toBeLessThan(DUPLICATE_NAME_SIMILARITY)
  })
})

describe("중복 후보 찾기", () => {
  const existing = [
    { id: 1, name: "할매국밥", slug: "1-연희동-할매국밥" },
    { id: 2, name: "연희 손만두", slug: "2-연희동-연희-손만두" },
    { id: 3, name: "옛날순대국밥", slug: "3-연희동-옛날순대국밥" },
  ]

  it("비슷한 이름만, 더 비슷한 순으로", () => {
    expect(findDuplicates("할매 국밥(2호점)", existing).map((r) => r.id)).toEqual([1])
    expect(findDuplicates("손만두", existing).map((r) => r.id)).toEqual([2])
    expect(findDuplicates("평양냉면", existing)).toEqual([])
  })
})
