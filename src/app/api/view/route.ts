import { type NextRequest } from "next/server"
import { getUserId } from "@/lib/auth"
import { createAdminClient } from "@/lib/supabase/admin"

// 가게 화면을 열면 한 번 센다 ("내 평가 영향" 보상, TIERS.md §5-3). 브라우저 탭마다 가게당 한 번만 보낸다 (view-beacon.tsx).
// 그 가게를 평가한 사람이 연 것은 DB 함수가 빼고 센다. 누가 열었는지는 남기지 않는다.
// shortcut: 같은 사람이 탭을 새로 열거나 스크립트로 부르면 또 센다. 숫자는 그 가게를 평가한 사람에게만 보이고
//   점수에는 쓰지 않아 지금은 막지 않는다. 부풀리기가 보이면 사용자·IP별로 하루 한 번만 세게 바꾼다.
export async function POST(request: NextRequest) {
  const body: unknown = await request.json().catch(() => null)
  const id = typeof body === "object" && body !== null && "restaurantId" in body ? body.restaurantId : null
  if (typeof id !== "number" || !Number.isSafeInteger(id) || id <= 0) return new Response(null, { status: 400 })
  const viewer = await getUserId()
  // 생성된 타입은 p_viewer를 null 불가로 적지만, 로그인 안 한 손님은 null로 보낸다
  const { error } = await createAdminClient().rpc("record_view", { p_restaurant_id: id, p_viewer: viewer as string })
  if (error) {
    console.error("record_view", error)
    return new Response(null, { status: 500 })
  }
  return new Response(null, { status: 204 })
}
