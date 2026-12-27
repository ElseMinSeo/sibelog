import { describe, expect, it } from "vitest"
import type { Reward } from "@/config/tiers"
import { createI18n } from "@/lib/i18n/core"
import {
  gauge,
  isT2,
  meetsT3,
  nextTier,
  reachedRewards,
  remainingText,
  saltinessShort,
  saltinessText,
  t3Checklist,
  type TierStats,
} from "@/lib/tiers"

const ko = createI18n("ko", {})

const base: TierStats = {
  reviews: 0,
  weeks: 0,
  categories: 0,
  price_bands: 0,
  score_values: 0,
  max_score_ratio: 0,
  five_ratio: 0,
  pair_count: 0,
  pair_consistency: null,
}
const s = (o: Partial<TierStats>): TierStats => ({ ...base, ...o })

// T3를 모두 채운 숫자 (20건, 8주, 분류 3, 가격대 2, 점수 4칸, 쏠림 0.5, 5점 0.1, 짝 비교 10번 중 8번)
const t3 = s({
  reviews: 20,
  weeks: 8,
  categories: 3,
  price_bands: 2,
  score_values: 4,
  max_score_ratio: 0.5,
  five_ratio: 0.1,
  pair_count: 10,
  pair_consistency: 0.8,
})

describe("T2 조건", () => {
  it("7건과 4주를 둘 다 채워야 한다", () => {
    expect(isT2(s({ reviews: 7, weeks: 4 }))).toBe(true)
    expect(isT2(s({ reviews: 30, weeks: 3 }))).toBe(false)
    expect(isT2(s({ reviews: 6, weeks: 10 }))).toBe(false)
  })
})

describe("T3 조건", () => {
  it("경계값이면 채운 것이다", () => {
    expect(meetsT3(t3)).toBe(true)
  })

  it.each<[string, Partial<TierStats>]>([
    ["평가 19건", { reviews: 19 }],
    ["7주", { weeks: 7 }],
    ["분류 2개", { categories: 2 }],
    ["가격대 1개", { price_bands: 1 }],
    ["점수 3칸", { score_values: 3 }],
    ["한 점수 61%", { max_score_ratio: 0.61 }],
    ["5점 11%", { five_ratio: 0.11 }],
    ["짝 비교 9번 (판단 불가)", { pair_count: 9, pair_consistency: 1 }],
    ["짝 비교 일치율 null", { pair_consistency: null }],
    ["짝 비교 일치율 79%", { pair_consistency: 0.79 }],
  ])("%s이면 못 채운다", (_, o) => {
    expect(meetsT3({ ...t3, ...o })).toBe(false)
  })

  it("양·폭은 숫자를, 판단 조건은 충족 여부만 준다", () => {
    const list = t3Checklist(s({ reviews: 12, categories: 5 }))
    expect(list.find((c) => c.label === "유효 평가")).toEqual({ label: "유효 평가", met: false, value: "12/20" })
    expect(list.find((c) => c.label === "음식 분류##count")).toEqual({ label: "음식 분류##count", met: true, value: "3/3" })
    for (const c of list.slice(4)) expect(c.value).toBeUndefined()
  })

  it("평가가 하나도 없으면 비율 조건도 채운 것이 아니다", () => {
    const list = t3Checklist(base)
    expect(list.every((c) => !c.met)).toBe(true)
  })
})

describe("다음 등급 (TIERS.md §13-3)", () => {
  it("저장 직후에는 T1→T2만 본다", () => {
    expect(nextTier(1, s({ reviews: 7, weeks: 4 }), false)).toEqual({ tier: 2, reason: "promote" })
    expect(nextTier(1, t3, false)).toEqual({ tier: 2, reason: "promote" })
    expect(nextTier(2, t3, false)).toBeNull()
    expect(nextTier(3, base, false)).toBeNull()
  })

  it("밤 판정: 조건을 채우면 T3, 못 지키면 T3에서 T2로", () => {
    expect(nextTier(2, t3, true)).toEqual({ tier: 3, reason: "promote" })
    expect(nextTier(1, t3, true)).toEqual({ tier: 3, reason: "promote" })
    expect(nextTier(3, { ...t3, five_ratio: 0.2 }, true)).toEqual({ tier: 2, reason: "judgment_fail" })
    expect(nextTier(3, t3, true)).toBeNull()
  })

  it("T2는 1로 내려가지 않고, T4 이상은 건드리지 않는다", () => {
    expect(nextTier(2, base, true)).toBeNull()
    expect(nextTier(3, base, true)).toEqual({ tier: 2, reason: "judgment_fail" })
    expect(nextTier(4, base, true)).toBeNull()
    expect(nextTier(5, t3, true)).toBeNull()
  })

  it("T1이 조건을 못 채우면 그대로", () => {
    expect(nextTier(1, s({ reviews: 6, weeks: 4 }), true)).toBeNull()
  })
})

describe("중간 보상", () => {
  it("지점마다 두 조건을 다 채우면 열린다", () => {
    expect(reachedRewards(s({ reviews: 2, weeks: 1 }))).toEqual([])
    expect(reachedRewards(s({ reviews: 3, weeks: 1 }))).toEqual(["mini_report"])
    expect(reachedRewards(s({ reviews: 1, weeks: 2 }))).toEqual(["impact_alerts"])
    expect(reachedRewards(s({ reviews: 5, weeks: 3 }))).toEqual(["mini_report", "impact_alerts", "taste_match"])
    expect(reachedRewards(s({ reviews: 7, weeks: 4 }))).toEqual(["mini_report", "impact_alerts", "taste_match", "full_report"])
  })
})

describe("진행 게이지 (TIERS.md §5-2)", () => {
  it("덜 찬 쪽 기준: 6/7건, 2/4주 → 50%", () => {
    expect(gauge(s({ reviews: 6, weeks: 2 }), new Set()).progress).toBe(0.5)
    expect(gauge(s({ reviews: 20, weeks: 9 }), new Set()).progress).toBe(1)
  })

  it("다음 보상과 남은 조건", () => {
    const g = gauge(s({ reviews: 4, weeks: 1 }), new Set())
    expect(g.next).toEqual({ reward: "impact_alerts", reviews: 0, weeks: 1 })
    expect(gauge(s({ reviews: 4, weeks: 2 }), new Set()).next).toEqual({ reward: "taste_match", reviews: 1, weeks: 1 })
  })

  it("한 번 열린 보상은 숫자가 줄어도 열린 채로 둔다", () => {
    const unlocked = new Set<Reward>(["mini_report", "impact_alerts", "taste_match"])
    const g = gauge(s({ reviews: 2, weeks: 1 }), unlocked)
    expect(g.marks.filter((m) => m.open).map((m) => m.reward)).toEqual(["mini_report", "impact_alerts", "taste_match"])
    expect(g.next?.reward).toBe("full_report")
  })

  it("지점은 두 조건을 모두 채우는 진행률에 찍는다", () => {
    expect(gauge(base, new Set()).marks.map((m) => Math.round(m.at * 100))).toEqual([43, 50, 75, 100])
  })
})

describe("짠 정도 문구", () => {
  it("음수는 짜게, 양수는 후하게, 0에 가까우면 같게", () => {
    expect(saltinessText(-0.8, ko)).toBe("다른 사람보다 평균 0.8점 짜게 줘요.")
    expect(saltinessText(1.25, ko)).toBe("다른 사람보다 평균 1.3점 후하게 줘요.")
    expect(saltinessText(0.04, ko)).toBe("다른 사람과 거의 같게 줘요.")
    expect(saltinessText(-0.04, ko)).toBe("다른 사람과 거의 같게 줘요.")
    expect(saltinessText(null, ko)).toContain("견줄 수 없어요")
    expect(saltinessShort(-0.33, ko)).toBe("0.3점 짜게")
    expect(saltinessShort(0, ko)).toBe("거의 같게")
  })
})

describe("남은 조건 문구", () => {
  it("남은 것만 말한다 (받침에 맞춘 조사)", () => {
    expect(remainingText({ reviews: 2, weeks: 1 }, ko.t)).toBe("평가 2건, 평가한 주 1주가 더 쌓이면 열려요.")
    expect(remainingText({ reviews: 3, weeks: 0 }, ko.t)).toBe("평가 3건이 더 쌓이면 열려요.")
    expect(remainingText({ reviews: 0, weeks: 2 }, ko.t)).toBe("평가한 주 2주가 더 쌓이면 열려요.")
  })
})
