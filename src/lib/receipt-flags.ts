import "server-only"
import { RECEIPT_FLAGS } from "@/config/rating"
import type { createAdminClient } from "@/lib/supabase/admin"

const F = RECEIPT_FLAGS

/** 운영자 화면에 보이는 위조 의심 표시 (receipt_flags, 20261221000001_receipt_flags.sql). */
export const RECEIPT_FLAG_LABELS: Record<string, string> = {
  similar_image: "다른 평가에 올라온 영수증 사진과 거의 같아요",
  many_same_day: `같은 날짜 영수증이 ${F.sameDayPlaces}곳 이상이에요`,
  far_same_day: `같은 날짜에 ${F.farKm}km 넘게 떨어진 가게 영수증이 있어요`,
  new_account_burst: `가입하고 ${F.newAccountHours}시간 안에 영수증을 ${F.newAccountReceipts}장 이상 올렸어요`,
  date_mismatch: `영수증 날짜가 평가한 날보다 뒤이거나 ${F.dateGapDays}일 넘게 앞이에요`,
}

/** 영수증마다 걸린 의심 표시. 표시가 없는 영수증은 빈 배열. */
export async function receiptFlags(admin: ReturnType<typeof createAdminClient>, ids: number[]): Promise<Map<number, string[]>> {
  if (!ids.length) return new Map()
  const { data, error } = await admin.rpc("receipt_flags", {
    p_ids: ids,
    p_similar_bits: F.similarBits,
    p_same_day: F.sameDayPlaces,
    p_far_km: F.farKm,
    p_new_hours: F.newAccountHours,
    p_new_count: F.newAccountReceipts,
    p_date_gap_days: F.dateGapDays,
  })
  if (error) throw error
  return new Map(data.map((row) => [row.receipt_id, row.flags]))
}
