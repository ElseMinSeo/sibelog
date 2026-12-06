import { describe, expect, it } from "vitest"
import { MAX_TAGS, MIN_DWELL_MS } from "@/config/rating"
import {
  hasRequiredReason,
  isReviewValid,
  parseReviewForm,
  requiredReasonPolarity,
  type TagInfo,
} from "@/lib/rating/review"

const goodTaste: TagInfo = { id: 1, axis: "ingredient", polarity: "positive", is_reason: true }
const badTaste: TagInfo = { id: 2, axis: "seasoning", polarity: "negative", is_reason: true }
const neutral: TagInfo = { id: 3, axis: "seasoning", polarity: "neutral", is_reason: false }
const kindService: TagInfo = { id: 4, axis: "service", polarity: "positive", is_reason: false }

describe("0점·5점 이유 태그 (SPEC §4)", () => {
  it("0점은 부정 이유, 5점은 긍정 이유가 필요하고 나머지는 필요 없다", () => {
    expect(requiredReasonPolarity(0)).toBe("negative")
    expect(requiredReasonPolarity(5)).toBe("positive")
    for (const s of [1, 2, 3, 4]) expect(requiredReasonPolarity(s)).toBeNull()
  })

  it("0점에 부정 이유 태그가 있으면 통과", () => {
    expect(hasRequiredReason(0, [badTaste])).toBe(true)
  })

  it("0점에 긍정 이유 태그만 있으면 막힌다", () => {
    expect(hasRequiredReason(0, [goodTaste])).toBe(false)
  })

  it("5점에 이유가 아닌 태그(서비스, 중립)만 있으면 막힌다", () => {
    expect(hasRequiredReason(5, [kindService, neutral])).toBe(false)
    expect(hasRequiredReason(5, [kindService, goodTaste])).toBe(true)
  })

  it("1~4점은 태그가 없어도 통과", () => {
    expect(hasRequiredReason(2, [])).toBe(true)
  })
})

describe("유효 리뷰 판정 (SPEC §4)", () => {
  const base = { tasteScore: 2, tags: [neutral], dwellMs: MIN_DWELL_MS }

  it("점수 + 태그 1개 이상 + 체류 시간이면 유효", () => {
    expect(isReviewValid(base)).toBe(true)
  })

  it("체류 시간이 설정값보다 1ms라도 짧으면 무효", () => {
    expect(isReviewValid({ ...base, dwellMs: MIN_DWELL_MS - 1 })).toBe(false)
  })

  it("태그가 없으면 무효 (저장은 된다)", () => {
    expect(isReviewValid({ ...base, tags: [] })).toBe(false)
  })

  it("5점인데 긍정 이유가 없으면 무효", () => {
    expect(isReviewValid({ ...base, tasteScore: 5, tags: [neutral] })).toBe(false)
    expect(isReviewValid({ ...base, tasteScore: 5, tags: [goodTaste] })).toBe(true)
  })
})

function form(fields: Record<string, string | string[]>) {
  const fd = new FormData()
  for (const [k, v] of Object.entries(fields)) {
    for (const one of Array.isArray(v) ? v : [v]) fd.append(k, one)
  }
  return fd
}

describe("평가 폼 읽기", () => {
  it("필수는 맛 점수 하나. 선택 항목은 비워 두면 null", () => {
    const r = parseReviewForm(form({ restaurantId: "7", tasteScore: "1" }))
    expect(r.success).toBe(true)
    if (!r.success) return
    expect(r.data).toEqual({
      restaurantId: 7,
      tasteScore: 1,
      valueScore: null,
      revisitIntent: null,
      comment: null,
      tagIds: [],
    })
  })

  it("모든 항목을 읽는다. 같은 태그를 두 번 보내도 한 번으로 친다", () => {
    const r = parseReviewForm(
      form({
        restaurantId: "7",
        tasteScore: "0",
        valueScore: "3",
        revisitIntent: "no",
        comment: "  국물이 식어서 나왔다  ",
        tagIds: ["2", "2", "3"],
      }),
    )
    expect(r.success).toBe(true)
    if (!r.success) return
    expect(r.data).toMatchObject({
      tasteScore: 0,
      valueScore: 3,
      revisitIntent: false,
      comment: "국물이 식어서 나왔다",
      tagIds: [2, 3],
    })
  })

  it("맛 점수가 없거나 0~5 밖이면 오류", () => {
    expect(parseReviewForm(form({ restaurantId: "7" })).success).toBe(false)
    expect(parseReviewForm(form({ restaurantId: "7", tasteScore: "6" })).success).toBe(false)
    expect(parseReviewForm(form({ restaurantId: "7", tasteScore: "2.5" })).success).toBe(false)
  })

  it(`태그는 ${MAX_TAGS}개까지`, () => {
    const tagIds = Array.from({ length: MAX_TAGS + 1 }, (_, i) => String(i + 1))
    const r = parseReviewForm(form({ restaurantId: "7", tasteScore: "2", tagIds }))
    expect(r.success).toBe(false)
  })

  it("코멘트는 300자까지", () => {
    const ok = parseReviewForm(form({ restaurantId: "7", tasteScore: "2", comment: "가".repeat(300) }))
    const tooLong = parseReviewForm(form({ restaurantId: "7", tasteScore: "2", comment: "가".repeat(301) }))
    expect(ok.success).toBe(true)
    expect(tooLong.success).toBe(false)
  })
})
