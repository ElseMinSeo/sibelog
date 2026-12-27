import { z } from "zod"
import { COMMENT_MAX, MAX_TAGS, MIN_DWELL_MS } from "@/config/rating"
import type { Msg } from "@/lib/i18n/core"

export type Polarity = "positive" | "negative" | "neutral"

/** 판정에 필요한 태그 정보만. */
export type TagInfo = {
  id: number
  axis: string
  polarity: Polarity | string
  is_reason: boolean
}

/** 0점은 부정 이유, 5점은 긍정 이유가 필요하다 (SPEC §4). */
export function requiredReasonPolarity(tasteScore: number): "negative" | "positive" | null {
  if (tasteScore === 0) return "negative"
  if (tasteScore === 5) return "positive"
  return null
}

export function hasRequiredReason(tasteScore: number, tags: TagInfo[]): boolean {
  const need = requiredReasonPolarity(tasteScore)
  return need === null || tags.some((t) => t.is_reason && t.polarity === need)
}

/**
 * 유효 리뷰 판정 (SPEC §4). 조건 4(한 사람 한 가게 한 건)는 DB의 unique 제약이 지킨다.
 * 무효여도 리뷰는 저장한다. 사용자에게 알리지 않는다.
 */
export function isReviewValid(review: { tasteScore: number; tags: TagInfo[]; dwellMs: number }): boolean {
  return (
    Number.isInteger(review.tasteScore) &&
    review.tasteScore >= 0 &&
    review.tasteScore <= 5 &&
    review.tags.length >= 1 &&
    review.dwellMs >= MIN_DWELL_MS &&
    hasRequiredReason(review.tasteScore, review.tags)
  )
}

const optionalScore = z
  .union([z.literal(""), z.coerce.number().int().min(0).max(5)])
  .optional()
  .transform((v) => (v === "" || v === undefined ? null : v))

const PICK_SCORE: Msg = "맛 점수를 골라 주세요"

const reviewFormSchema = z.object({
  restaurantId: z.coerce.number().int().positive(),
  tasteScore: z.coerce
    .number({ error: PICK_SCORE })
    .int(PICK_SCORE)
    .min(0, PICK_SCORE)
    .max(5, PICK_SCORE),
  valueScore: optionalScore,
  revisitIntent: z
    .enum(["yes", "no", ""])
    .optional()
    .transform((v) => (v === "yes" ? true : v === "no" ? false : null)),
  comment: z
    .string()
    .optional()
    .transform((v) => v?.trim() || null)
    .refine((v) => v === null || v.length <= COMMENT_MAX, `한 줄 코멘트는 ${COMMENT_MAX}자까지 쓸 수 있어요` as const satisfies Msg),
  tagIds: z
    .array(z.coerce.number().int().positive())
    .transform((ids) => [...new Set(ids)])
    .refine((ids) => ids.length <= MAX_TAGS, `태그는 ${MAX_TAGS}개까지 고를 수 있어요` as const satisfies Msg),
})

export type ReviewForm = z.output<typeof reviewFormSchema>

/** 평가 폼을 읽는다. 서버 액션에서 쓴다 (클라이언트 값은 믿지 않는다). */
export function parseReviewForm(fd: FormData) {
  const tasteScore = fd.get("tasteScore")
  return reviewFormSchema.safeParse({
    restaurantId: fd.get("restaurantId"),
    // 빈 값을 0점으로 바꾸지 않게: 없으면 undefined로 넘겨 오류를 낸다
    tasteScore: tasteScore === null || tasteScore === "" ? undefined : tasteScore,
    valueScore: fd.get("valueScore") ?? undefined,
    revisitIntent: fd.get("revisitIntent") ?? undefined,
    comment: fd.get("comment") ?? undefined,
    tagIds: fd.getAll("tagIds"),
  })
}
