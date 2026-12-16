"use server"

import { BAYES_C } from "@/config/rating"
import { getUserId } from "@/lib/auth"
import { checkNickname, NICKNAME_DAYS, nextNicknameChange } from "@/lib/nickname"
import { formatDate } from "@/lib/rating/format"
import { removeUserReceiptImages } from "@/lib/receipt-store"
import { createAdminClient } from "@/lib/supabase/admin"
import { createClient } from "@/lib/supabase/server"

export type AccountState = { ok: true } | { ok: false; error: string } | null

/** 닉네임 바꾸기. 30일에 한 번. 직접 고른 이름끼리는 겹치지 않는다 (DB 고유 인덱스). */
export async function changeNickname(_prev: AccountState, fd: FormData): Promise<AccountState> {
  const userId = await getUserId()
  if (!userId) return { ok: false, error: "로그인이 풀렸어요. 다시 로그인한 뒤 바꿔 주세요." }
  const checked = checkNickname(fd.get("nickname"))
  if (!checked.ok) return checked

  const admin = createAdminClient()
  const { data: me, error: readError } = await admin.from("users").select("nickname, nickname_changed_at").eq("id", userId).single()
  if (readError) {
    console.error("changeNickname read", readError)
    return { ok: false, error: "바꾸지 못했어요. 잠시 뒤 다시 해 주세요." }
  }
  if (me.nickname === checked.value) return { ok: true }
  const next = nextNicknameChange(me.nickname_changed_at, new Date())
  if (next) return { ok: false, error: `닉네임은 ${NICKNAME_DAYS}일에 한 번 바꿀 수 있어요. ${formatDate(next.toISOString())}부터 다시 바꿀 수 있어요.` }

  const { error } = await admin
    .from("users")
    .update({ nickname: checked.value, nickname_changed_at: new Date().toISOString() })
    .eq("id", userId)
  if (error) {
    if (error.code === "23505") return { ok: false, error: "이미 누가 쓰는 닉네임이에요. 다른 이름을 골라 주세요." }
    console.error("changeNickname", error)
    return { ok: false, error: "바꾸지 못했어요. 잠시 뒤 다시 해 주세요." }
  }
  return { ok: true }
}

/**
 * 계정 지우기. 되돌릴 수 없다.
 * 평가를 먼저 지우고 그 가게 점수를 다시 계산한 뒤(한 트랜잭션), 로그인 계정을 지운다.
 * 계정이 지워지면 신고·등록한 가게에 남은 내 id는 DB가 비운다 (on delete set null).
 */
export async function deleteAccount(): Promise<AccountState> {
  const userId = await getUserId()
  if (!userId) return { ok: false, error: "로그인이 풀렸어요. 다시 로그인한 뒤 지워 주세요." }

  const admin = createAdminClient()
  // 영수증 사진은 저장소에 따로 있어 행이 지워져도 남는다. 먼저 지운다.
  await removeUserReceiptImages(admin, userId)
  // 1분 여유: 앱 서버와 DB 시계가 조금 달라도 아래 다시 계산이 빠뜨리지 않게
  const since = new Date(Date.now() - 60_000).toISOString()
  const { error: reviewError } = await admin.rpc("delete_user_reviews", { p_user_id: userId, p_bayes_c: BAYES_C })
  if (reviewError) {
    console.error("deleteAccount reviews", reviewError)
    return { ok: false, error: "지우지 못했어요. 잠시 뒤 다시 해 주세요." }
  }
  const { error } = await admin.auth.admin.deleteUser(userId)
  if (error) {
    console.error("deleteAccount user", error)
    return { ok: false, error: "평가는 지웠지만 계정은 지우지 못했어요. 잠시 뒤 다시 해 주세요." }
  }
  // 평가를 지운 뒤 계정을 지우기 전에 다른 탭에서 저장한 평가는 계정과 함께 연쇄로 지워져 점수에 남는다.
  // 저장하면 그 가게 점수가 그때 다시 계산되므로, 그 사이에 점수가 바뀐 가게를 한 번 더 계산한다.
  const { data: touched, error: touchedError } = await admin.from("restaurant_scores").select("restaurant_id").gte("updated_at", since)
  if (touchedError) console.error("deleteAccount touched", touchedError)
  for (const { restaurant_id } of touched ?? []) {
    const { error: recomputeError } = await admin.rpc("recompute_restaurant_score", { p_restaurant_id: restaurant_id, p_bayes_c: BAYES_C })
    if (recomputeError) console.error("deleteAccount recompute", restaurant_id, recomputeError)
  }
  // 계정이 이미 없으니 로그인 서버에 묻지 않고 이 브라우저의 쿠키만 지운다
  await (await createClient()).auth.signOut({ scope: "local" })
  return { ok: true }
}
