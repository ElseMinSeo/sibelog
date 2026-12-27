import { type Reward, tierConfig as cfg } from "@/config/tiers"
import type { I18n, Msg, T } from "@/lib/i18n/core"

/** DB의 tier_stats 한 줄 (supabase/migrations/20261221000002_tiers.sql) */
export type TierStats = {
  reviews: number
  weeks: number
  categories: number
  price_bands: number
  score_values: number
  max_score_ratio: number
  five_ratio: number
  pair_count: number
  pair_consistency: number | null
}

export function isT2(s: TierStats): boolean {
  return s.reviews >= cfg.T2_MIN_REVIEWS && s.weeks >= cfg.T2_MIN_WEEKS
}

export type CheckItem = { label: Msg; met: boolean; value?: string }

/**
 * T3까지 남은 조건 (TIERS.md §5-5). 양·폭은 숫자를, 판단 조건은 충족 여부만 보여 준다 (기준 숫자는 숨긴다).
 * 짝 비교는 판정 대상이 최소 횟수 미만이면 "아직 판단 불가"라 미충족이다.
 */
export function t3Checklist(s: TierStats): CheckItem[] {
  const n = (have: number, need: number) => ({ met: have >= need, value: `${Math.min(have, need)}/${need}` })
  return [
    { label: "유효 평가", ...n(s.reviews, cfg.T3_MIN_REVIEWS) },
    { label: "평가한 주", ...n(s.weeks, cfg.T3_MIN_WEEKS) },
    { label: "음식 분류##count", ...n(s.categories, cfg.T3_MIN_CATEGORIES) },
    { label: "가격대", ...n(s.price_bands, cfg.T3_MIN_PRICE_BANDS) },
    { label: "점수를 고루 씀", met: s.score_values >= cfg.T3_MIN_SCORE_VALUES },
    { label: "한 점수에 몰리지 않음", met: s.reviews > 0 && s.max_score_ratio <= cfg.T3_MAX_SINGLE_SCORE_RATIO },
    { label: "5점을 아껴 씀", met: s.reviews > 0 && s.five_ratio <= cfg.T3_MAX_FIVE_RATIO },
    {
      label: "짝 비교 답이 내 점수와 맞음",
      met: s.pair_consistency !== null && s.pair_count >= cfg.PAIR_MIN_COUNT && s.pair_consistency >= cfg.PAIR_CONSISTENCY_MIN,
    },
  ]
}

export function meetsT3(s: TierStats): boolean {
  return t3Checklist(s).every((c) => c.met)
}

export type TierReason = "promote" | "judgment_fail"

/**
 * 다음 등급 (TIERS.md §13-3). T4 이상은 건드리지 않고, T2 이상은 1로 내려가지 않는다.
 * judge=false(평가 저장 직후)는 T1→T2만 본다. T3 판정은 밤에만 한다 (judge=true).
 */
export function nextTier(current: number, s: TierStats, judge: boolean): { tier: number; reason: TierReason } | null {
  if (current >= 4) return null
  let tier = current
  if (judge && meetsT3(s)) tier = 3
  else if (judge && current === 3) tier = 2
  else if (current < 2 && isT2(s)) tier = 2
  if (tier === current) return null
  return { tier, reason: tier > current ? "promote" : "judgment_fail" }
}

/** 지금 숫자로 열려야 할 보상. 이미 열린 것은 DB에 남아 다시 잠기지 않는다. */
export function reachedRewards(s: TierStats): Reward[] {
  return cfg.T2_MILESTONES.filter((m) => s.reviews >= m.minReviews && s.weeks >= m.minWeeks).map((m) => m.reward)
}

export type Gauge = {
  /** 0~1. 두 조건 중 덜 찬 쪽 */
  progress: number
  reviews: { have: number; need: number }
  weeks: { have: number; need: number }
  /** 막대 위 보상 지점. at은 두 조건을 모두 채우는 진행률 */
  marks: { reward: Reward; at: number; open: boolean }[]
  /** 다음에 열릴 보상과 남은 조건 */
  next: { reward: Reward; reviews: number; weeks: number } | null
}

/** T1의 T2 진행 게이지 (TIERS.md §5-2) */
export function gauge(s: TierStats, unlocked: ReadonlySet<Reward>): Gauge {
  const r = cfg.T2_MIN_REVIEWS
  const w = cfg.T2_MIN_WEEKS
  const marks = cfg.T2_MILESTONES.map((m) => ({
    reward: m.reward,
    at: Math.max(m.minReviews / r, m.minWeeks / w),
    open: unlocked.has(m.reward) || (s.reviews >= m.minReviews && s.weeks >= m.minWeeks),
  }))
  const pending = cfg.T2_MILESTONES.find((m) => !marks.find((k) => k.reward === m.reward)?.open)
  return {
    progress: Math.min(1, s.reviews / r, s.weeks / w),
    reviews: { have: s.reviews, need: r },
    weeks: { have: s.weeks, need: w },
    marks,
    next: pending
      ? { reward: pending.reward, reviews: Math.max(0, pending.minReviews - s.reviews), weeks: Math.max(0, pending.minWeeks - s.weeks) }
      : null,
  }
}

/** 짠 정도 짧게: "0.8점 짜게", "거의 같게". 음수면 짜게, 양수면 후하게 준다. */
export function saltinessShort(saltiness: number, { t, dec }: Pick<I18n, "t" | "dec">): string {
  const v = Math.abs(saltiness).toFixed(1)
  return v === "0.0" ? t("거의 같게") : t(saltiness < 0 ? "{v}점 짜게" : "{v}점 후하게", { v: dec(v) })
}

/** 짠 정도 한 줄 (TIERS.md §5-3) */
export function saltinessText(saltiness: number | null, { t, dec }: Pick<I18n, "t" | "dec">): string {
  if (saltiness === null) return t("아직 다른 사람과 같이 평가한 가게가 없어 견줄 수 없어요.")
  const v = Math.abs(saltiness).toFixed(1)
  if (v === "0.0") return t("다른 사람과 거의 같게 줘요.")
  return t(saltiness < 0 ? "다른 사람보다 평균 {v}점 짜게 줘요." : "다른 사람보다 평균 {v}점 후하게 줘요.", { v: dec(v) })
}

/** 게이지 아래 "다음 보상까지" 문구 */
export function remainingText({ reviews, weeks }: { reviews: number; weeks: number }, t: T): string {
  if (reviews && weeks) return t("평가 {reviews}건, 평가한 주 {weeks}주가 더 쌓이면 열려요.", { reviews, weeks })
  if (reviews) return t("평가 {reviews}건이 더 쌓이면 열려요.", { reviews })
  return t("평가한 주 {weeks}주가 더 쌓이면 열려요.", { weeks })
}
