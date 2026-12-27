import type { Msg } from "@/lib/i18n/core"

// 튜닝 숫자와 점수 문구는 여기 한 곳에만 둔다 (SPEC §14 "코드에 박지 말 것").
// BAYES_C를 바꿨으면 운영자 화면에서 "점수 다시 계산"을 누르거나 다음 주간 계산을 기다린다.

/** 가게 점수를 한꺼번에 다시 계산하는 때 (화면 문구). 실제 일정은 vercel.json의 crons (매주 수 17:00 UTC). */
export const SCORE_SCHEDULE = "매주 목요일 새벽 2시"

/** 베이지안 평균의 C. 클수록 리뷰가 적은 가게가 평균(m) 쪽으로 끌려간다. */
export const BAYES_C = 10

/** 평가 화면에 머문 시간이 이보다 짧으면 저장은 하되 무효로 표시한다 (조용히). */
export const MIN_DWELL_MS = 3000

/** 한 평가에 고를 수 있는 태그 수 (이유 태그 포함). */
export const MAX_TAGS = 5

/** 유효 리뷰가 이보다 적으면 점수 옆에 건수를 같이 보여 준다 (SPEC §8). */
export const LOW_COUNT_THRESHOLD = 20

/** 한 줄 코멘트 최대 글자 수. DB 제약(300)과 같아야 한다. */
export const COMMENT_MAX = 300

/** 가게 등록 중복 경고: 이름 유사도(0~1)가 이 값 이상이면 경고한다. */
export const DUPLICATE_NAME_SIMILARITY = 0.6

/** 가게 이름·주소 길이. DB 제약과 같아야 한다. */
export const NAME_MAX = 60
export const ADDRESS_MIN = 5
export const ADDRESS_MAX = 200

/** 점수 문구 (SPEC §3). 입력 화면에는 문구만 보여 준다. 3점은 제안 문구, 4·5점은 미확정. */
export const SCORE_LABELS = [
  "다시 갈 일은 없다",
  "또 가도 괜찮다",
  "남한테 추천할 수 있다",
  "일부러 찾아갈 만하다",
  "이 동네에서 이 음식은 여기다",
  "이것 하나 먹으러 멀리 갈 만하다",
] as const satisfies readonly Msg[]

/** 가격 대비 0~5. 맛 점수와 같은 결로, 낸 돈에 비해 어땠는지만 말한다. */
export const VALUE_LABELS = [
  "돈이 아깝다",
  "값보다 조금 아쉽다",
  "낸 만큼 먹었다",
  "값에 비해 괜찮다",
  "이 값이면 싸다",
  "이 값에 이게 나오나 싶다",
] as const satisfies readonly Msg[]

/** 가격대 1~5 (SPEC §5는 양끝만 정함. 가운데 세 칸은 초안). 1인 기준. */
export const PRICE_BANDS = [
  { value: 1, label: "1만원 미만" },
  { value: 2, label: "1만원대" },
  { value: 3, label: "2~3만원대" },
  { value: 4, label: "4~9만원대" },
  { value: 5, label: "10만원 이상" },
] as const satisfies readonly { value: number; label: Msg }[]

/** 영수증 인증: 영수증 날짜가 올린 날부터 이 날수 안이어야 자동으로 인증한다. 사용자와 정할 값 (docs/plans/2026-12-16-receipt.md). */
export const RECEIPT_MAX_AGE_DAYS = 90

/** 영수증 사진 최대 크기(바이트). 저장소 버킷 제한(20261216000003_receipts.sql)과 같아야 한다. 브라우저가 줄여 보내서 보통 훨씬 작다. */
export const RECEIPT_MAX_BYTES = 3_670_016

/** 브라우저가 영수증 사진을 줄일 때 긴 변 픽셀. 글자를 읽기에 충분하다. */
export const RECEIPT_MAX_SIDE = 1600

/**
 * 영수증 위조 의심 표시 기준 (receipt_flags, docs/plans/2026-12-16-receipt.md "위조 대비"). 하나라도 걸리면 바로 인증하지 않고
 * 운영자가 본다. 거절하지는 않는다. 값은 합성 영수증과 짐작으로 정했으니 실제 영수증이 쌓이면 다시 본다.
 */
export const RECEIPT_FLAGS = {
  /** 사진 지문(512비트)이 이 비트 수 이하로 다르면 '거의 같은 사진' */
  similarBits: 10,
  /** 한 사람이 같은 영수증 날짜에 이만큼 이상의 가게 */
  sameDayPlaces: 4,
  /** 한 사람의 같은 영수증 날짜 가게 둘이 이 거리(km) 넘게 떨어짐 */
  farKm: 100,
  /** 가입하고 이 시간 안에 */
  newAccountHours: 24,
  /** 영수증을 이만큼 이상 */
  newAccountReceipts: 3,
  /** 영수증 날짜가 평가를 처음 쓴 날보다 이 날수 넘게 앞 */
  dateGapDays: 30,
} as const

/** 운영자가 영수증을 거절할 때 고르는 이유. 올린 사람에게 그대로 보인다. */
export const RECEIPT_REJECT_REASONS = [
  "가게 이름이 안 보이거나 다른 가게 영수증이에요.",
  `날짜가 안 보이거나 ${RECEIPT_MAX_AGE_DAYS}일이 지난 영수증이에요.`,
  "글자를 읽을 수 없어요. 밝은 곳에서 다시 찍어 주세요.",
  "영수증 사진이 아니에요.",
  "이미 다른 평가에 쓴 영수증이에요.",
] as const satisfies readonly Msg[]
