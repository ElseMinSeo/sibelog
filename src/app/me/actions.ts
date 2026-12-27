"use server"

import { BAYES_C } from "@/config/rating"
import { getUserId } from "@/lib/auth"
import { getI18n } from "@/lib/i18n/server"
import { checkNickname, NICKNAME_DAYS, nextNicknameChange } from "@/lib/nickname"
import { LIMITS } from "@/lib/rate-limit"
import { removeReceiptImages, removeUserReceiptImages } from "@/lib/receipt-store"
import { createAdminClient } from "@/lib/supabase/admin"
import { createClient } from "@/lib/supabase/server"

export type AccountState = { ok: true } | { ok: false; error: string } | null

/** 닉네임 바꾸기. 30일에 한 번. 직접 고른 이름끼리는 겹치지 않는다 (DB 고유 인덱스). */
export async function changeNickname(_prev: AccountState, fd: FormData): Promise<AccountState> {
  const [userId, { t, date }] = await Promise.all([getUserId(), getI18n()])
  if (!userId) return { ok: false, error: t("로그인이 풀렸어요. 다시 로그인한 뒤 바꿔 주세요.") }
  const checked = checkNickname(fd.get("nickname"))
  if (!checked.ok) return { ok: false, error: t(checked.error) }

  const admin = createAdminClient()
  const { data: me, error: readError } = await admin.from("users").select("nickname, nickname_changed_at").eq("id", userId).single()
  if (readError) {
    console.error("changeNickname read", readError)
    return { ok: false, error: t("바꾸지 못했어요. 잠시 뒤 다시 해 주세요.") }
  }
  if (me.nickname === checked.value) return { ok: true }
  const next = nextNicknameChange(me.nickname_changed_at, new Date())
  if (next) {
    const vars = { days: NICKNAME_DAYS, date: date(next.toISOString()) }
    return { ok: false, error: t("닉네임은 {days}일에 한 번 바꿀 수 있어요. {date}부터 다시 바꿀 수 있어요.", vars) }
  }

  const { error } = await admin
    .from("users")
    .update({ nickname: checked.value, nickname_changed_at: new Date().toISOString() })
    .eq("id", userId)
  if (error) {
    if (error.code === "23505") return { ok: false, error: t("이미 누가 쓰는 닉네임이에요. 다른 이름을 골라 주세요.") }
    console.error("changeNickname", error)
    return { ok: false, error: t("바꾸지 못했어요. 잠시 뒤 다시 해 주세요.") }
  }
  return { ok: true }
}

/**
 * 내 평가 하나 지우기. 되돌릴 수 없다. 가게 점수에서는 다음 주간 계산 때 빠진다 (계정 지우기와 같다).
 * - 운영자가 내린 평가는 지우지 못한다: 지우고 다시 쓰면 내린 것이 풀리기 때문. 계정을 지우면 함께 지워진다.
 * - 영수증을 올린 지 한 시간이 안 됐으면 기다리게 한다: 지우면 영수증 기록도 사라져 시간당 한도(글자 읽기 비용)를 피할 수 있기 때문.
 */
export async function deleteReview(_prev: AccountState, fd: FormData): Promise<AccountState> {
  const [userId, { t }] = await Promise.all([getUserId(), getI18n()])
  if (!userId) return { ok: false, error: t("로그인이 풀렸어요. 다시 로그인한 뒤 지워 주세요.") }
  const FAILED = { ok: false, error: t("지우지 못했어요. 잠시 뒤 다시 해 주세요.") } as const
  const id = Number(fd.get("reviewId"))
  if (!Number.isSafeInteger(id) || id <= 0) return FAILED

  const admin = createAdminClient()
  const { data: review, error: readError } = await admin
    .from("reviews")
    .select("is_hidden, receipts(image_path, created_at)")
    .eq("id", id)
    .eq("user_id", userId)
    .maybeSingle()
  if (readError) {
    console.error("deleteReview read", readError)
    return FAILED
  }
  if (!review) return { ok: true } // 이미 지웠다 (두 번 누름)
  if (review.is_hidden) return { ok: false, error: t("운영자가 목록에서 내린 평가는 지울 수 없어요.") }
  const since = Date.now() - LIMITS.receipt.minutes * 60_000
  if (review.receipts.some((r) => Date.parse(r.created_at) > since)) {
    return { ok: false, error: t("영수증을 올린 지 한 시간이 지나야 지울 수 있어요. 잠시 뒤 다시 해 주세요.") }
  }

  // 태그·영수증 기록·짝 비교는 DB가 함께 지운다 (on delete cascade). 사이에 운영자가 내렸으면 지우지 않는다
  const { error } = await admin.from("reviews").delete().eq("id", id).eq("user_id", userId).eq("is_hidden", false)
  if (error) {
    console.error("deleteReview", error)
    return FAILED
  }
  await removeReceiptImages(admin, review.receipts.flatMap((r) => r.image_path ?? []))
  // shortcut: 지우기와 개수 고치기가 두 단계다. 여기서 실패해도 다음에 평가를 저장할 때 다시 센다
  const { count, error: countError } = await admin.from("reviews").select("id", { count: "exact", head: true }).eq("user_id", userId).eq("is_valid", true)
  if (countError) console.error("deleteReview count", countError)
  else {
    const { error: updateError } = await admin.from("users").update({ valid_review_count: count ?? 0 }).eq("id", userId)
    if (updateError) console.error("deleteReview count update", updateError)
  }
  return { ok: true }
}

/**
 * 계정 지우기. 되돌릴 수 없다.
 * 평가를 먼저 지우고 로그인 계정을 지운다. 가게 점수는 다음 주간 계산에서 평가를 빼고 다시 매긴다.
 * 계정이 지워지면 신고·등록한 가게에 남은 내 id는 DB가 비운다 (on delete set null).
 */
export async function deleteAccount(): Promise<AccountState> {
  const [userId, { t }] = await Promise.all([getUserId(), getI18n()])
  if (!userId) return { ok: false, error: t("로그인이 풀렸어요. 다시 로그인한 뒤 지워 주세요.") }

  const admin = createAdminClient()
  // 영수증 사진은 저장소에 따로 있어 행이 지워져도 남는다. 먼저 지운다.
  await removeUserReceiptImages(admin, userId)
  const { error: reviewError } = await admin.rpc("delete_user_reviews", { p_user_id: userId, p_bayes_c: BAYES_C })
  if (reviewError) {
    console.error("deleteAccount reviews", reviewError)
    return { ok: false, error: t("지우지 못했어요. 잠시 뒤 다시 해 주세요.") }
  }
  const { error } = await admin.auth.admin.deleteUser(userId)
  if (error) {
    console.error("deleteAccount user", error)
    return { ok: false, error: t("평가는 지웠지만 계정은 지우지 못했어요. 잠시 뒤 다시 해 주세요.") }
  }
  // 계정이 이미 없으니 로그인 서버에 묻지 않고 이 브라우저의 쿠키만 지운다
  await (await createClient()).auth.signOut({ scope: "local" })
  return { ok: true }
}
