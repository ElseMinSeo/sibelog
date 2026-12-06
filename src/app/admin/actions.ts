"use server"

import { revalidatePath } from "next/cache"
import { BAYES_C } from "@/config/rating"
import { isAdmin } from "@/lib/auth"
import { createAdminClient } from "@/lib/supabase/admin"
import { parseRestaurantRef } from "@/lib/url"

// 운영자 작업. 모두 운영자인지 먼저 확인한다 (페이지가 막혀 있어도 액션은 따로 불릴 수 있다).

async function guard() {
  if (!(await isAdmin())) throw new Error("운영자만 할 수 있습니다.")
  return createAdminClient()
}

export type MergeState =
  | { ok: true; message: string }
  | { ok: false; error: string }
  | { ok: false; preview: { source: Brief; target: Brief; moving: number } }
  | null
type Brief = { id: number; name: string; address: string }

/** 가게 합치기. 처음 누르면 두 가게를 보여 주고, 확인을 한 번 더 받은 뒤 합친다. */
export async function mergeRestaurants(_prev: MergeState, fd: FormData): Promise<MergeState> {
  const admin = await guard()
  const sourceId = parseRestaurantRef(String(fd.get("source") ?? ""))
  const targetId = parseRestaurantRef(String(fd.get("target") ?? ""))
  if (!sourceId || !targetId) return { ok: false, error: "가게 번호나 가게 주소(/r/…)를 넣어 주세요." }
  if (sourceId === targetId) return { ok: false, error: "같은 가게끼리는 합칠 수 없습니다." }

  if (fd.get("confirm") !== "1") {
    const { data } = await admin.from("restaurants").select("id, name, address, merged_into").in("id", [sourceId, targetId])
    const source = data?.find((r) => r.id === sourceId)
    const target = data?.find((r) => r.id === targetId)
    if (!source || !target) return { ok: false, error: "가게를 찾지 못했습니다. 번호를 확인해 주세요." }
    if (source.merged_into || target.merged_into) return { ok: false, error: "이미 다른 가게로 합쳐진 가게가 있습니다." }
    const { count } = await admin.from("reviews").select("id", { count: "exact", head: true }).eq("restaurant_id", sourceId)
    return { ok: false, preview: { source, target, moving: count ?? 0 } }
  }

  const { error } = await admin.rpc("merge_restaurants", { p_source: sourceId, p_target: targetId, p_bayes_c: BAYES_C })
  if (error) {
    if (error.code === "P0002" || error.code === "22023") return { ok: false, error: error.message }
    console.error("mergeRestaurants", error)
    return { ok: false, error: "합치지 못했습니다. 잠시 뒤 다시 시도해 주세요." }
  }
  revalidatePath("/admin")
  return { ok: true, message: `${sourceId}번 가게를 ${targetId}번 가게로 합쳤습니다. 옛 주소는 남은 가게로 이동합니다.` }
}

/** 평가 숨기기/다시 보이기. 숨겨도 점수에서는 빼지 않는다 (SPEC §11). */
export async function setReviewHidden(fd: FormData) {
  const admin = await guard()
  const id = Number(fd.get("reviewId"))
  if (!Number.isSafeInteger(id) || id <= 0) return
  const { error } = await admin.from("reviews").update({ is_hidden: fd.get("hidden") === "1" }).eq("id", id)
  if (error) throw error
  revalidatePath("/admin")
}

export async function resolveReport(fd: FormData) {
  const admin = await guard()
  const id = Number(fd.get("reportId"))
  if (!Number.isSafeInteger(id) || id <= 0) return
  const { error } = await admin.from("reports").update({ status: "resolved" }).eq("id", id)
  if (error) throw error
  revalidatePath("/admin")
}

/** 분류 평균(m)과 모든 가게 점수를 지금 다시 계산한다 (밤 작업과 같은 일). BAYES_C를 바꾼 뒤에. */
export async function recomputeScores() {
  const admin = await guard()
  const { error } = await admin.rpc("refresh_score_priors", { p_bayes_c: BAYES_C })
  if (error) throw error
  revalidatePath("/admin")
}
