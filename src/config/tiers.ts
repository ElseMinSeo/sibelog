import type { Msg } from "@/lib/i18n/core"

// 평가자 등급 설정 (docs/TIERS.md §13-5). 숫자는 Phase 1 데이터를 보고 바꿀 수 있게 여기 한 곳에만 둔다.
// 가중치·시즌·T4·T5 값은 아직 쓰지 않아 넣지 않았다 (TIERS.md §13-5에 있다).

/**
 * 등급을 켜고 끄는 스위치. false면 승급·강등, 내 평가 화면의 등급·보상, 평가 목록의 등급 이름이 모두 숨는다.
 * 짝 비교 질문과 가게 조회수 기록은 꺼도 계속한다 (나중에 소급할 수 없는 데이터라서. TIERS.md §13-1).
 */
export const TIERS_ENABLED = true

/** 화면 이름. 임시 이름이다 (TIERS.md §15 "티어 화면 이름"). */
export const TIER_NAMES: Record<number, Msg> = { 1: "입문", 2: "참여자", 3: "평가자", 4: "감별가", 5: "심사위원" }

/** 운영자 화면의 등급 기록 이유 (tier_history.reason) */
export const TIER_REASON_LABELS: Record<string, string> = {
  promote: "조건 충족",
  judgment_fail: "판단 조건 미달",
  admin: "운영자",
  season_reset: "시즌 리셋",
  quota_out: "정원 밖",
  test_pass: "변별 테스트 통과",
  review_pass: "심사 통과",
}

export type Reward = "mini_report" | "impact_alerts" | "taste_match" | "full_report"

export const REWARD_NAMES: Record<Reward, Msg> = {
  mini_report: "입맛 리포트",
  impact_alerts: "내 평가 영향",
  taste_match: "입맛 비슷한 평가자",
  full_report: "입맛 리포트 전체판",
}

export const tierConfig = {
  // T2: 유효 평가 7건 + 서로 다른 4주. 저장하는 순간 바로 올린다
  T2_MIN_REVIEWS: 7,
  T2_MIN_WEEKS: 4,
  T2_MILESTONES: [
    { reward: "mini_report", minReviews: 3, minWeeks: 0 },
    { reward: "impact_alerts", minReviews: 0, minWeeks: 2 },
    { reward: "taste_match", minReviews: 5, minWeeks: 3 },
    { reward: "full_report", minReviews: 7, minWeeks: 4 }, // = T2 달성
  ] as const satisfies readonly { reward: Reward; minReviews: number; minWeeks: number }[],

  // T3: 매일 밤 다시 본다. 판단 조건을 못 지키면 T2로
  T3_MIN_REVIEWS: 20,
  T3_MIN_WEEKS: 8,
  T3_MIN_CATEGORIES: 3, // 대분류 기준 (TIERS.md §15를 이렇게 정했다)
  T3_MIN_PRICE_BANDS: 2,
  T3_MIN_SCORE_VALUES: 4,
  T3_MAX_SINGLE_SCORE_RATIO: 0.6,
  T3_MAX_FIVE_RATIO: 0.1,

  // 짝 비교
  PAIR_PROMPT_RATE: 1 / 3,
  PAIR_WINDOW: 30,
  PAIR_MIN_COUNT: 10,
  PAIR_CONSISTENCY_MIN: 0.8,
} as const

/** 보상 화면 숫자 */
export const REWARD_CONFIG = {
  /** 내 평가 영향: 최근 며칠 */
  IMPACT_DAYS: 7,
  /** 입맛 리포트: 자주 쓴 태그 몇 개 */
  TOP_TAGS: 3,
  /** 입맛 비슷한 평가자: 유효 평가가 이만큼 있는 사람끼리, 자주 쓴 태그 몇 개로, 몇 명까지 */
  MATCH_MIN_REVIEWS: 5,
  MATCH_TOP_TAGS: 5,
  MATCH_PEERS: 3,
  /** 그 사람들이 이 점수 이상 준 가게를 몇 곳까지 */
  MATCH_PLACE_MIN_SCORE: 4,
  MATCH_PLACES: 5,
} as const
