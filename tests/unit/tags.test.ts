import { describe, expect, it } from "vitest"
import { splitTagCounts, tagsForRestaurant, type Tag } from "@/lib/rating/tags"

const tags: Tag[] = [
  { id: 1, label: "재료가 좋음", axis: "ingredient", polarity: "positive", is_reason: true, category_id: null, sort_order: 10 },
  { id: 2, label: "간이 안 맞음", axis: "seasoning", polarity: "negative", is_reason: true, category_id: null, sort_order: 70 },
  { id: 3, label: "친절함", axis: "service", polarity: "positive", is_reason: false, category_id: null, sort_order: 220 },
  { id: 4, label: "만두피가 얇음", axis: "texture", polarity: "positive", is_reason: false, category_id: 30, sort_order: 110 },
  { id: 5, label: "국물이 진함", axis: "flavor", polarity: "positive", is_reason: false, category_id: 31, sort_order: 110 },
  { id: 6, label: "한식 공통", axis: "flavor", polarity: "neutral", is_reason: false, category_id: 1, sort_order: 5 },
]

describe("가게에서 고를 수 있는 태그", () => {
  it("공통 태그 + 이 가게 분류 전용 + 상위 분류 전용, 순서대로", () => {
    const r = tagsForRestaurant(tags, { categoryId: 30, parentId: 1 })
    expect(r.taste.map((t) => t.id)).toEqual([6, 1, 2, 4])
    expect(r.other.map((t) => t.id)).toEqual([3])
  })

  it("0점 이유는 부정 이유 태그, 5점 이유는 긍정 이유 태그", () => {
    const r = tagsForRestaurant(tags, { categoryId: 30, parentId: 1 })
    expect(r.reasons.negative.map((t) => t.id)).toEqual([2])
    expect(r.reasons.positive.map((t) => t.id)).toEqual([1])
  })
})

describe("가게 상세의 태그 집계", () => {
  it("맛 태그는 상위 5개, 맛 말고(서비스 등)는 따로", () => {
    const counts = [
      { tag_id: 1, label: "a", axis: "ingredient", polarity: "positive", count: 9 },
      { tag_id: 3, label: "친절함", axis: "service", polarity: "positive", count: 8 },
      { tag_id: 2, label: "b", axis: "seasoning", polarity: "negative", count: 7 },
      { tag_id: 4, label: "c", axis: "texture", polarity: "positive", count: 6 },
      { tag_id: 5, label: "d", axis: "flavor", polarity: "positive", count: 5 },
      { tag_id: 7, label: "e", axis: "cooking", polarity: "positive", count: 4 },
      { tag_id: 8, label: "f", axis: "cooking", polarity: "positive", count: 3 },
      { tag_id: 9, label: "웨이팅 김", axis: "wait", polarity: "neutral", count: 2 },
    ]
    const r = splitTagCounts(counts)
    expect(r.taste.map((t) => t.tag_id)).toEqual([1, 2, 4, 5, 7])
    expect(r.other.map((t) => t.tag_id)).toEqual([3, 9])
  })
})
