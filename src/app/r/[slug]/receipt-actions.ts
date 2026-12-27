"use server"

import { createHash, randomUUID } from "node:crypto"
import { RECEIPT_MAX_AGE_DAYS, RECEIPT_MAX_BYTES, RECEIPT_REJECT_REASONS } from "@/config/rating"
import { getUserId } from "@/lib/auth"
import { getI18n } from "@/lib/i18n/server"
import { overLimit } from "@/lib/rate-limit"
import { canAutoVerify, dedupeKey, imageType, nameOnReceipt, readReceipt, todayKst } from "@/lib/receipt"
import { receiptFlags } from "@/lib/receipt-flags"
import { receiptFingerprint } from "@/lib/receipt-hash"
import { readReceiptText } from "@/lib/receipt-ocr"
import { RECEIPT_BUCKET, removeReceiptImages } from "@/lib/receipt-store"
import { createAdminClient } from "@/lib/supabase/admin"

export type ReceiptState =
  | { ok: true; status: "verified" | "pending" }
  | { ok: true; status: "rejected"; reason: string }
  | { ok: false; error: string }
  | null

const FAILED = "올리지 못했어요. 잠시 뒤 다시 올려 주세요."
const DUPLICATE = RECEIPT_REJECT_REASONS[4]

/**
 * 영수증 올리기 (docs/plans/2026-12-16-receipt.md). 내 평가가 있는 가게에만.
 * 사진을 비공개 저장소에 넣고, 글자 읽기 키가 있으면 바로 확인한다. 바로 인증되지 않으면 운영자가 본다.
 * 위조 의심 표시(receipt_flags)가 하나라도 걸리면 다 읽혀도 바로 인증하지 않는다. 올린 사람에게 이유는 알리지 않는다.
 */
export async function uploadReceipt(_prev: ReceiptState, fd: FormData): Promise<ReceiptState> {
  const [userId, { t }] = await Promise.all([getUserId(), getI18n()])
  if (!userId) return { ok: false, error: t("로그인이 풀렸어요. 다시 로그인한 뒤 올려 주세요.") }
  const restaurantId = Number(fd.get("restaurantId"))
  if (!Number.isSafeInteger(restaurantId) || restaurantId <= 0) return { ok: false, error: t("가게를 찾지 못했어요. 화면을 새로 고쳐 주세요.") }
  const file = fd.get("image")
  if (!(file instanceof File) || file.size === 0) return { ok: false, error: t("영수증 사진을 골라 주세요.") }
  if (file.size > RECEIPT_MAX_BYTES) return { ok: false, error: t("사진이 너무 커요. 3MB 이하로 올려 주세요.") }
  const bytes = new Uint8Array(await file.arrayBuffer())
  const type = imageType(bytes)
  if (!type) return { ok: false, error: t("사진 파일(JPG, PNG, WebP)만 올릴 수 있어요.") }

  const admin = createAdminClient()
  const { data: review, error: reviewError } = await admin
    .from("reviews")
    .select("id, restaurants(name), receipts(status)")
    .eq("user_id", userId)
    .eq("restaurant_id", restaurantId)
    .maybeSingle()
  if (reviewError) {
    console.error("uploadReceipt review", reviewError)
    return { ok: false, error: t(FAILED) }
  }
  if (!review?.restaurants) return { ok: false, error: t("이 가게에 남긴 평가가 없어요. 평가를 먼저 남겨 주세요.") }
  if (review.receipts.some((r) => r.status !== "rejected")) return { ok: false, error: t("이 평가에는 이미 영수증을 올렸어요.") }

  const limited = await overLimit(admin, "receipt", userId)
  if (limited) return { ok: false, error: t(limited) }

  const sha = createHash("sha256").update(bytes).digest("hex")
  const { count: sameImage, error: shaError } = await admin
    .from("receipts")
    .select("id", { count: "exact", head: true })
    .eq("image_sha256", sha)
  if (shaError) {
    console.error("uploadReceipt sha", shaError)
    return { ok: false, error: t(FAILED) }
  }
  if (sameImage) return { ok: false, error: t("이미 올린 적 있는 사진이에요. 영수증을 다시 찍어 올려 주세요.") }

  // 올릴 때마다 다른 경로. 같은 사진을 동시에 두 번 보내면 늦은 쪽이 지우는 사진이 먼저 들어간 쪽 사진이 되지 않게
  const path = `${userId}/${review.id}-${sha.slice(0, 16)}-${randomUUID().slice(0, 8)}.${type.ext}`
  const fingerprint = await receiptFingerprint(bytes)
  const upload = await admin.storage.from(RECEIPT_BUCKET).upload(path, bytes, { contentType: type.mime })
  if (upload.error) {
    console.error("uploadReceipt storage", upload.error)
    return { ok: false, error: t(FAILED) }
  }
  const { data: receipt, error: insertError } = await admin
    .from("receipts")
    .insert({ review_id: review.id, user_id: userId, image_path: path, image_sha256: sha, image_dhash: fingerprint && `x${fingerprint}` })
    .select("id")
    .single()
  if (insertError) {
    await removeReceiptImages(admin, [path])
    // 같은 순간에 두 번 보낸 경우: 먼저 들어간 것이 남는다
    if (insertError.code === "23505") return { ok: false, error: t("이 평가에는 이미 영수증을 올렸어요.") }
    console.error("uploadReceipt insert", insertError)
    return { ok: false, error: t(FAILED) }
  }

  // 글자 읽기. 키가 없거나 못 읽으면 운영자 확인으로 남는다.
  const text = await readReceiptText(bytes)
  if (text === null) return { ok: true, status: "pending" }
  const today = todayKst()
  const facts = readReceipt(text, today)
  const nameFound = nameOnReceipt(text, review.restaurants.name)
  const auto = canAutoVerify(facts, nameFound, review.restaurants.name, today, RECEIPT_MAX_AGE_DAYS)
  const decidedAt = new Date().toISOString()
  const { error: updateError } = await admin
    .from("receipts")
    .update({ visit_date: facts.date, dedupe_key: dedupeKey(facts), name_found: nameFound })
    .eq("id", receipt.id)
  if (updateError?.code === "23505") {
    // 같은 날짜·승인번호의 영수증이 이미 다른 평가에 쓰였다 (다시 찍은 사진이라 사진 해시는 달랐다)
    const { error } = await admin
      .from("receipts")
      .update({ status: "rejected", reject_reason: DUPLICATE, decided_by: "auto", decided_at: decidedAt, image_path: null, visit_date: facts.date })
      .eq("id", receipt.id)
    if (error) {
      console.error("uploadReceipt reject", error)
      return { ok: true, status: "pending" }
    }
    await removeReceiptImages(admin, [path])
    return { ok: true, status: "rejected", reason: t(DUPLICATE) }
  }
  if (updateError) {
    console.error("uploadReceipt read", updateError)
    return { ok: true, status: "pending" }
  }
  if (!auto) return { ok: true, status: "pending" }
  // 읽은 날짜까지 넣은 뒤에 본다 (같은 날 여러 곳, 평가 날짜와 어긋남)
  const flags = await receiptFlags(admin, [receipt.id]).catch((error) => {
    console.error("uploadReceipt flags", error)
    return null
  })
  if (!flags || flags.get(receipt.id)?.length) return { ok: true, status: "pending" }
  const { error: verifyError } = await admin
    .from("receipts")
    .update({ status: "verified", decided_by: "auto", decided_at: decidedAt, image_path: null })
    .eq("id", receipt.id)
    .eq("status", "pending")
  if (verifyError) {
    console.error("uploadReceipt verify", verifyError)
    return { ok: true, status: "pending" }
  }
  await removeReceiptImages(admin, [path])
  return { ok: true, status: "verified" }
}
