import { createHmac, timingSafeEqual } from "node:crypto"

// 체류 시간은 서버가 잰다. 평가 화면을 그릴 때 연 시각에 서명한 토큰을 넣고,
// 저장할 때 그 토큰으로 "연 시각 → 지금"을 계산한다. 브라우저가 보낸 숫자는 믿지 않는다.
// 토큰이 없거나 틀리면 0ms로 친다 → 무효 리뷰로 조용히 저장된다 (SPEC §4).

const INT_MAX = 2_147_483_647 // reviews.dwell_ms는 int

function sign(secret: string, userId: string, restaurantId: number, openedAt: number) {
  return createHmac("sha256", secret).update(`dwell:${userId}:${restaurantId}:${openedAt}`).digest("base64url")
}

export function signDwellToken(secret: string, userId: string, restaurantId: number, openedAt: number) {
  return `${openedAt}.${sign(secret, userId, restaurantId, openedAt)}`
}

export function readDwellMs(secret: string, token: string, userId: string, restaurantId: number, now: number) {
  const [openedAtText, sig, extra] = token.split(".")
  if (!openedAtText || !sig || extra !== undefined || !/^\d+$/.test(openedAtText)) return 0
  const openedAt = Number(openedAtText)
  const expected = Buffer.from(sign(secret, userId, restaurantId, openedAt))
  const given = Buffer.from(sig)
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return 0
  const dwell = now - openedAt
  if (dwell < 0) return 0
  return Math.min(dwell, INT_MAX)
}
