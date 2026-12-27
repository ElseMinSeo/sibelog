"use server"

import { z } from "zod"
import { BAYES_C } from "@/config/rating"
import { tierConfig } from "@/config/tiers"
import { getUserId } from "@/lib/auth"
import type { Database } from "@/lib/database.types"
import type { Msg } from "@/lib/i18n/core"
import { getI18n } from "@/lib/i18n/server"
import { readDwellMs, signDwellToken } from "@/lib/rating/dwell"
import { hasRequiredReason, isReviewValid, parseReviewForm } from "@/lib/rating/review"
import { overLimit } from "@/lib/rate-limit"
import { createAdminClient } from "@/lib/supabase/admin"
import { refreshAfterSave } from "@/lib/tier-server"

// 체류 시간 토큰 서명 키. secret 키는 서버에만 있으니 따로 비밀값을 두지 않는다.
const dwellSecret = () => process.env.SUPABASE_SECRET_KEY!

/** 평가 시트를 열 때 부른다. 연 시각에 서명한 토큰을 준다 (체류 시간은 서버가 잰다). */
export async function startReview(restaurantId: number): Promise<string | null> {
  const userId = await getUserId()
  if (!userId || !Number.isSafeInteger(restaurantId) || restaurantId <= 0) return null
  return signDwellToken(dwellSecret(), userId, restaurantId, Date.now())
}

/** 저장 직후 묻는 짝 비교 (TIERS.md §6-3). a는 방금 저장한 가게, b는 전에 평가한 같은 종류의 가게 */
export type PairQuestion = { id: number; a: string; b: string }

export type SaveReviewState = { ok: true; at: number; pair: PairQuestion | null } | { ok: false; error: string } | null

// 짝 비교를 묻는 비율. e2e는 PAIR_PROMPT_RATE=1로 늘 묻게 한다 (playwright.config.ts)
const pairRate = () => Number(process.env.PAIR_PROMPT_RATE ?? tierConfig.PAIR_PROMPT_RATE)

export async function saveReview(_prev: SaveReviewState, fd: FormData): Promise<SaveReviewState> {
  const [userId, { t, tx }] = await Promise.all([getUserId(), getI18n()])
  if (!userId) return { ok: false, error: t("로그인이 풀렸어요. 다시 로그인한 뒤 저장해 주세요.") }

  const parsed = parseReviewForm(fd)
  if (!parsed.success) return { ok: false, error: tx(parsed.error.issues[0]?.message ?? "입력한 내용을 확인해 주세요.") }
  const input = parsed.data

  const admin = createAdminClient()
  const limited = await overLimit(admin, "review", userId, { restaurantId: input.restaurantId })
  if (limited) return { ok: false, error: t(limited) }
  const { data: tags, error: tagError } = input.tagIds.length
    ? await admin.from("tags").select("id, axis, polarity, is_reason").in("id", input.tagIds)
    : { data: [], error: null }
  if (tagError) {
    console.error("saveReview tags", tagError)
    return { ok: false, error: t("저장하지 못했어요. 잠시 뒤 다시 눌러 주세요.") }
  }
  if (tags.length !== input.tagIds.length) return { ok: false, error: t("고를 수 없는 태그가 있어요. 화면을 새로 고친 뒤 다시 골라 주세요.") }
  if (!hasRequiredReason(input.tasteScore, tags)) {
    return { ok: false, error: t("{n}점을 준 이유를 하나 이상 골라 주세요.", { n: input.tasteScore }) }
  }

  // 유효 판정은 서버가 한다. 무효여도 저장하고 알리지 않는다 (SPEC §4).
  const dwellMs = readDwellMs(dwellSecret(), String(fd.get("dwellToken") ?? ""), userId, input.restaurantId, Date.now())
  const isValid = isReviewValid({ tasteScore: input.tasteScore, tags, dwellMs })

  // 생성된 타입은 함수 인자를 모두 null 불가로 적지만, 선택 항목은 null로 보내야 한다 (빼면 함수를 못 찾는다)
  const args = {
    p_user_id: userId,
    p_restaurant_id: input.restaurantId,
    p_taste_score: input.tasteScore,
    p_value_score: input.valueScore,
    p_revisit_intent: input.revisitIntent,
    p_comment: input.comment,
    p_dwell_ms: dwellMs,
    p_is_valid: isValid,
    p_tag_ids: input.tagIds,
    p_bayes_c: BAYES_C,
  } as unknown as Database["public"]["Functions"]["save_review"]["Args"]
  const { data: reviewId, error } = await admin.rpc("save_review", args)
  if (error) {
    if (error.code === "P0002") return { ok: false, error: t("이 가게는 지금 평가할 수 없어요. 합쳐졌거나 내려간 가게예요.") }
    if (error.code === "55000") return { ok: false, error: t("문을 닫은 가게라 평가를 남길 수 없어요. 지난 평가는 그대로 남아 있어요.") }
    if (error.code === "22023") return { ok: false, error: t("이 가게에 쓸 수 없는 태그가 있어요. 화면을 새로 고친 뒤 다시 골라 주세요.") }
    console.error("saveReview", error)
    return { ok: false, error: t("저장하지 못했어요. 잠시 뒤 다시 눌러 주세요.") }
  }
  await refreshAfterSave(admin, userId)
  return { ok: true, at: Date.now(), pair: isValid && Math.random() < pairRate() ? await askPair(admin, userId, reviewId) : null }
}

/** 짝 비교 상대를 골라 질문을 만든다. 상대가 없거나 실패하면 묻지 않는다 (저장은 이미 됐다). */
async function askPair(admin: ReturnType<typeof createAdminClient>, userId: string, reviewId: number): Promise<PairQuestion | null> {
  const { data, error } = await admin.rpc("ask_pair", { p_user_id: userId, p_review_id: reviewId })
  if (error) console.error("askPair", error)
  const row = data?.[0]
  if (!row) return null
  const { name } = await getI18n()
  return { id: row.pair_id, a: name(row.a_name), b: name(row.b_name) }
}

/** 짝 비교 답. winner가 null이면 건너뛰기. 그 사람이 받은 질문에 한 번만 답할 수 있다. */
export async function answerPair(pairId: number, winner: "a" | "b" | null): Promise<boolean> {
  const userId = await getUserId()
  if (!userId || !Number.isSafeInteger(pairId) || pairId <= 0 || !(winner === null || winner === "a" || winner === "b")) return false
  const args = { p_user_id: userId, p_pair_id: pairId, p_winner: winner } as Database["public"]["Functions"]["answer_pair"]["Args"]
  const { data, error } = await createAdminClient().rpc("answer_pair", args)
  if (error) console.error("answerPair", error)
  return data === true
}

export type ReportState = { ok: true } | { ok: false; error: string } | null

const reportSchema = z.object({
  targetType: z.enum(["restaurant", "review"]),
  targetId: z.string().regex(/^\d{1,15}$/),
  reason: z
    .string()
    .trim()
    .min(1, "무엇이 문제인지 한 줄이라도 적어 주세요." satisfies Msg)
    .max(500, "500자까지 쓸 수 있어요." satisfies Msg),
})

/** 신고·정정 요청. 운영자 화면의 신고 목록으로 간다. */
export async function report(_prev: ReportState, fd: FormData): Promise<ReportState> {
  const [userId, { t, tx }] = await Promise.all([getUserId(), getI18n()])
  if (!userId) return { ok: false, error: t("로그인한 뒤 보낼 수 있어요.") }
  const parsed = reportSchema.safeParse({
    targetType: fd.get("targetType"),
    targetId: fd.get("targetId"),
    reason: fd.get("reason") ?? "",
  })
  if (!parsed.success) return { ok: false, error: tx(parsed.error.issues[0]?.message ?? "입력한 내용을 확인해 주세요.") }

  const admin = createAdminClient()
  const limited = await overLimit(admin, "report", userId)
  if (limited) return { ok: false, error: t(limited) }
  const { error } = await admin.from("reports").insert({
    reporter_id: userId,
    target_type: parsed.data.targetType,
    target_id: parsed.data.targetId,
    reason: parsed.data.reason,
  })
  if (error) {
    console.error("report", error)
    return { ok: false, error: t("보내지 못했어요. 잠시 뒤 다시 눌러 주세요.") }
  }
  return { ok: true }
}
