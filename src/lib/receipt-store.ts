import "server-only"
import type { createAdminClient } from "@/lib/supabase/admin"

type Admin = ReturnType<typeof createAdminClient>

/** 영수증 사진 저장소 (비공개, 20261216000003_receipts.sql). 사진은 `사용자id/평가id-해시.확장자`에 둔다. */
export const RECEIPT_BUCKET = "receipts"

/** 사진 지우기. 실패해도 쓰기 흐름은 멈추지 않는다 (사진만 남고, 운영자 화면에는 보이지 않는다). */
export async function removeReceiptImages(admin: Admin, paths: string[]) {
  if (!paths.length) return
  const { error } = await admin.storage.from(RECEIPT_BUCKET).remove(paths)
  if (error) console.error("removeReceiptImages", error)
}

/** 계정을 지울 때: 그 사람 폴더의 사진을 모두 지운다 (행이 없는 사진까지). 한 번에 1000개씩 비울 때까지. */
export async function removeUserReceiptImages(admin: Admin, userId: string) {
  for (;;) {
    const { data, error } = await admin.storage.from(RECEIPT_BUCKET).list(userId, { limit: 1000 })
    if (error) return console.error("removeUserReceiptImages list", error)
    if (!data.length) return
    const { error: removeError } = await admin.storage.from(RECEIPT_BUCKET).remove(data.map((f) => `${userId}/${f.name}`))
    // 지우지 못하면 같은 목록을 되풀이하게 되므로 멈춘다
    if (removeError) return console.error("removeUserReceiptImages", removeError)
    if (data.length < 1000) return
  }
}
