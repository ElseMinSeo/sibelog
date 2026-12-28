import { z } from "zod"
import type { Msg } from "@/lib/i18n/core"

/** 이메일 가입·로그인 입력 규칙. 서버 액션이 쓰고, 단위 테스트로 지킨다. */

export const PASSWORD_MIN = 8 // supabase/config.jsonc의 minimum_password_length, 아래 문구의 숫자와 같게
const PASSWORD_MAX_BYTES = 72 // Supabase(bcrypt)가 받는 끝. 한글은 한 글자가 3바이트

type Checked = { ok: true; value: string } | { ok: false; error: Msg }

export function checkEmail(raw: unknown): Checked {
  const parsed = z.email().max(254).safeParse(String(raw ?? "").trim().toLowerCase())
  return parsed.success ? { ok: true, value: parsed.data } : { ok: false, error: "이메일 주소를 다시 확인해 주세요. 예: name@example.com" }
}

export function checkPassword(raw: unknown): Checked {
  const value = typeof raw === "string" ? raw : ""
  if (value.length < PASSWORD_MIN) return { ok: false, error: "비밀번호는 8자 이상으로 정해 주세요." }
  if (new TextEncoder().encode(value).length > PASSWORD_MAX_BYTES) return { ok: false, error: "비밀번호가 너무 길어요. 영문·숫자 72자, 한글 24자까지 쓸 수 있어요." }
  return { ok: true, value }
}

/** 메일로 받은 번호. 붙여 넣을 때 섞인 빈칸은 뺀다. 자릿수는 Supabase 설정(Email OTP Length, 6~10)을 따르므로 못 박지 않는다. */
export function checkCode(raw: unknown): Checked {
  const value = String(raw ?? "").replace(/\s/g, "")
  return /^\d{6,10}$/.test(value) ? { ok: true, value } : { ok: false, error: "메일로 받은 번호를 숫자로 적어 주세요." }
}

/**
 * 메일 보내기가 막힌 까닭. Supabase는 둘 다 over_email_send_rate_limit으로 알려 줘서 문장으로 가른다.
 * 같은 주소로 방금 보냈으면 1분, 사이트 전체의 시간당 한도를 다 썼으면 한 시간쯤 걸린다.
 */
export function mailLimitText(message: string): Msg {
  return /after \d+ seconds/.test(message)
    ? "방금 메일을 보냈어요. 메일함을 먼저 보고, 안 왔으면 1분 뒤 다시 눌러 주세요."
    : "지금 보낼 수 있는 메일을 다 썼어요. 한 시간쯤 뒤 다시 해 주세요."
}
