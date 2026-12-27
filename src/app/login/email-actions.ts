"use server"

import { randomUUID } from "node:crypto"
import { redirect } from "next/navigation"
import { checkCode, checkEmail, checkPassword } from "@/lib/email-auth"
import { getI18n } from "@/lib/i18n/server"
import { createAdminClient } from "@/lib/supabase/admin"
import { createClient } from "@/lib/supabase/server"
import { safeNextPath } from "@/lib/url"

// shortcut: 모든 요청이 이 서버의 IP로 나가서, Supabase의 IP별 한도(5분에 번호 확인 30번, 가입·번호 보내기 30번, 로그인 150번)를 이용자 모두가 나눠 쓴다.
//   번호·비밀번호 맞히기는 막아 주지만, 누가 한도를 다 쓰면 다른 사람도 잠시 막힌다.
//   그럴 만큼 커지면 Supabase의 "IP address forwarding"을 켜고 Sb-Forwarded-For로 이용자 IP를 넘긴다.

export type EmailState = { ok: true } | { ok: false; error: string; unconfirmed?: true } | null
export type CodeMode = "signup" | "reset"

const BUSY = "지금은 요청이 많아요. 5분 뒤 다시 해 주세요."

export async function signInEmail(_prev: EmailState, fd: FormData): Promise<EmailState> {
  const { t } = await getI18n()
  const email = checkEmail(fd.get("email"))
  if (!email.ok) return { ok: false, error: t(email.error) }
  const supabase = await createClient()
  const { error } = await supabase.auth.signInWithPassword({ email: email.value, password: String(fd.get("password") ?? "") })
  if (error) {
    // 비밀번호까지 맞았을 때만 오는 오류라, 가입한 이메일인지 남에게 새지 않는다
    if (error.code === "email_not_confirmed") return { ok: false, error: t("이메일 확인이 아직 안 끝났어요."), unconfirmed: true }
    if (error.code === "over_request_rate_limit") return { ok: false, error: t(BUSY) }
    if (error.code !== "invalid_credentials" && error.code !== "validation_failed") {
      console.error("signInEmail", error)
      return { ok: false, error: t("로그인하지 못했어요. 잠시 뒤 다시 해 주세요.") }
    }
    return { ok: false, error: t("이메일이나 비밀번호가 맞지 않아요.") }
  }
  redirect(safeNextPath(String(fd.get("next") ?? "/")))
}

/**
 * 1단계: 메일로 6자리 번호를 보낸다. 가입한 이메일인지는 어느 쪽이든 알려 주지 않는다 (화면 안내 문구로 대신한다).
 * 비밀번호는 번호를 확인한 뒤에 받는다. 그래서 가입할 때는 아무도 모르는 임시 비밀번호를 넣는다.
 */
export async function sendCode(mode: CodeMode, fd: FormData): Promise<EmailState> {
  const { t } = await getI18n()
  const email = checkEmail(fd.get("email"))
  if (!email.ok) return { ok: false, error: t(email.error) }
  if (mode === "signup" && fd.get("over14") !== "on") return { ok: false, error: t("만 14세 이상만 가입할 수 있어요.") }

  const supabase = await createClient()
  let error
  if (mode === "signup") {
    const res = await supabase.auth.signUp({ email: email.value, password: `${randomUUID()}Aa1!` })
    error = res.error?.code === "user_already_exists" ? null : res.error
    if (res.data.session) {
      // Supabase의 "Confirm email"이 꺼져 있으면 메일 확인 없이 들어와진다. 남의 이메일로 가입할 수 있으니 막는다.
      console.error("sendCode: Supabase의 Confirm email이 꺼져 있다")
      await supabase.auth.signOut()
      return { ok: false, error: t("지금은 이메일로 가입할 수 없어요. 잠시 뒤 다시 해 주세요.") }
    }
  } else {
    error = (await supabase.auth.resetPasswordForEmail(email.value)).error
  }
  if (!error) return { ok: true }
  if (error.code === "over_email_send_rate_limit") return { ok: false, error: t("방금 번호를 보냈거나 메일이 몰려 있어요. 1분 뒤 다시 눌러 주세요.") }
  if (error.code === "over_request_rate_limit") return { ok: false, error: t(BUSY) }
  if (error.code === "email_address_invalid") return { ok: false, error: t("이 이메일로는 메일을 보낼 수 없어요. 다른 이메일을 적어 주세요.") }
  console.error("sendCode", mode, error)
  return { ok: false, error: t("메일을 보내지 못했어요. 잠시 뒤 다시 해 주세요.") }
}

/**
 * 2단계: 번호를 확인하고 비밀번호를 정한 뒤 로그인한다.
 * 비밀번호는 늘 덮어쓴다. 누가 남의 이메일로 먼저 가입을 걸어 두었어도 그때 넣은 비밀번호로 들어올 수 없게.
 */
export async function finishWithCode(mode: CodeMode, fd: FormData): Promise<EmailState> {
  const { t } = await getI18n()
  const email = checkEmail(fd.get("email"))
  if (!email.ok) return { ok: false, error: t(email.error) }
  const code = checkCode(fd.get("code"))
  if (!code.ok) return { ok: false, error: t(code.error) }
  // 번호는 한 번 쓰면 끝이라 비밀번호 규칙을 먼저 본다
  const password = checkPassword(fd.get("password"))
  if (!password.ok) return { ok: false, error: t(password.error) }

  const supabase = await createClient()
  const { data, error } = await supabase.auth.verifyOtp({ email: email.value, token: code.value, type: mode === "signup" ? "signup" : "recovery" })
  if (error || !data.user) {
    if (error?.code === "over_request_rate_limit") return { ok: false, error: t(BUSY) }
    if (error?.code !== "otp_expired") console.error("finishWithCode", mode, error)
    return { ok: false, error: t("번호가 맞지 않거나 시간이 지났어요. 가장 최근에 온 메일의 번호인지 확인해 주세요.") }
  }
  const { error: passwordError } = await createAdminClient().auth.admin.updateUserById(data.user.id, { password: password.value })
  if (passwordError) {
    console.error("finishWithCode password", passwordError)
    await supabase.auth.signOut()
    return { ok: false, error: t("이메일은 확인했지만 비밀번호를 정하지 못했어요. 로그인 화면의 '비밀번호 찾기'에서 다시 정해 주세요.") }
  }
  // 비밀번호가 샜을 수 있으니 다른 기기의 로그인은 끊는다
  const { error: othersError } = await supabase.auth.signOut({ scope: "others" })
  if (othersError) console.error("finishWithCode others", othersError)
  redirect(safeNextPath(String(fd.get("next") ?? "/")))
}
