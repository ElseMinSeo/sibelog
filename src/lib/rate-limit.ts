import type { Msg } from "@/lib/i18n/core"
import type { createAdminClient } from "@/lib/supabase/admin"

type Admin = ReturnType<typeof createAdminClient>

/**
 * 한 사람이 짧은 시간에 쓸 수 있는 양. 넘으면 잠시 막고 언제 다시 되는지 알린다.
 * 모든 쓰기는 서버 액션을 거치므로 (브라우저는 이 표에 바로 쓰지 못한다) 여기서 세면 된다.
 * shortcut: 세고 나서 쓰는 두 단계라, 같은 순간에 한꺼번에 보낸 요청은 모두 통과한다 (사람이 누르는 속도는 막지만 스크립트의 동시 요청은 못 막음).
 *   막아야 할 정도가 되면 DB 함수 안에서 사용자별 잠금을 걸고 세도록 옮긴다.
 */
export const LIMITS = {
  // 평가: 다녀온 가게를 몰아서 남기는 사람도 있어 넉넉히 둔다. 이미 남긴 가게의 평가 고치기는 막지 않는다.
  review: { max: 20, minutes: 10, message: "10분에 평가를 20곳까지 남길 수 있어요. 잠시 뒤 다시 저장해 주세요." },
  report: { max: 10, minutes: 60, message: "한 시간에 10건까지 보낼 수 있어요. 잠시 뒤 다시 보내 주세요." },
  restaurant: { max: 10, minutes: 60, message: "한 시간에 가게를 10곳까지 등록할 수 있어요. 잠시 뒤 다시 등록해 주세요." },
  // 영수증: 글자 읽기가 건마다 돈이 들어 거절된 것도 센다
  receipt: { max: 10, minutes: 60, message: "한 시간에 영수증을 10장까지 올릴 수 있어요. 잠시 뒤 다시 올려 주세요." },
} as const satisfies Record<string, { max: number; minutes: number; message: Msg }>

/** 한도를 넘었으면 보여 줄 문구, 아니면 null. 세지 못하면 막지 않는다 (쓰기 자체를 멈추지 않게). */
export async function overLimit(
  admin: Admin,
  kind: keyof typeof LIMITS,
  userId: string,
  opts: { restaurantId?: number } = {},
): Promise<Msg | null> {
  const limit = LIMITS[kind]
  const since = new Date(Date.now() - limit.minutes * 60_000).toISOString()
  let query
  if (kind === "review") {
    // 이미 남긴 가게의 평가 고치기는 세지도 막지도 않는다
    if (opts.restaurantId) {
      const mine = await admin
        .from("reviews")
        .select("id", { count: "exact", head: true })
        .eq("user_id", userId)
        .eq("restaurant_id", opts.restaurantId)
      if (!mine.error && mine.count) return null
    }
    query = admin.from("reviews").select("id", { count: "exact", head: true }).eq("user_id", userId).gte("updated_at", since)
  } else if (kind === "report") {
    query = admin.from("reports").select("id", { count: "exact", head: true }).eq("reporter_id", userId).gte("created_at", since)
  } else if (kind === "receipt") {
    query = admin.from("receipts").select("id", { count: "exact", head: true }).eq("user_id", userId).gte("created_at", since)
  } else {
    query = admin.from("restaurants").select("id", { count: "exact", head: true }).eq("created_by", userId).gte("created_at", since)
  }
  const { count, error } = await query
  if (error) {
    console.error("overLimit", kind, error)
    return null
  }
  return (count ?? 0) >= limit.max ? limit.message : null
}
