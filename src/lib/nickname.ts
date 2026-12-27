import type { Msg } from "@/lib/i18n/core"

/** 닉네임 규칙. 서버 액션이 쓰고, 단위 테스트로 지킨다. */

export const NICKNAME_DAYS = 30

const ALLOWED = /^[가-힣A-Za-z0-9_]+$/
// 운영자로 보일 수 있는 말. 들어 있기만 해도 막는다.
const RESERVED = ["운영자", "관리자", "시베로그", "admin"]

export function checkNickname(raw: unknown): { ok: true; value: string } | { ok: false; error: Msg } {
  const value = String(raw ?? "").normalize("NFC").trim()
  if (value.length < 2 || value.length > 12) return { ok: false, error: "닉네임은 2~12자로 적어 주세요." }
  if (!ALLOWED.test(value)) return { ok: false, error: "한글, 영문, 숫자, 밑줄(_)만 쓸 수 있어요." }
  const lower = value.toLowerCase()
  if (RESERVED.some((w) => lower.includes(w))) return { ok: false, error: "운영자로 보일 수 있는 이름은 쓸 수 없어요." }
  // 자동 닉네임(평가자-xxxxxx)은 DB에서 겹침 검사를 받지 않는다. 직접 고른 이름이 그 꼴을 흉내 내지 못하게 한다.
  if (value.startsWith("평가자")) return { ok: false, error: "'평가자'로 시작하는 이름은 자동 닉네임이라 쓸 수 없어요." }
  return { ok: true, value }
}

/** 마지막으로 바꾼 때로부터 30일이 안 지났으면 다시 바꿀 수 있는 때, 아니면 null. */
export function nextNicknameChange(changedAt: string | null, now: Date): Date | null {
  if (!changedAt) return null
  const next = new Date(new Date(changedAt).getTime() + NICKNAME_DAYS * 24 * 60 * 60 * 1000)
  return next > now ? next : null
}
