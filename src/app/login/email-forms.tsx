"use client"

import Link from "next/link"
import { startTransition, useActionState, useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { orFailed, submitKeepingInput } from "@/lib/action-error"
import { PASSWORD_MIN } from "@/lib/email-auth"
import { useI18n } from "@/lib/i18n/client"
import { finishWithCode, sendCode, signInEmail, type CodeMode, type EmailState } from "./email-actions"

const FAILED = {
  lost: "연결이 끊겼어요. 인터넷을 확인하고 다시 눌러 주세요.",
  failed: "처리하지 못했어요. 잠시 뒤 다시 해 주세요.",
} as const

export const textLink =
  "inline-flex min-h-11 items-center text-[15px] font-medium underline underline-offset-4 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"

function Field({ label, hint, ...props }: { label: string; hint?: string; id: string } & React.ComponentProps<"input">) {
  return (
    <div>
      <label htmlFor={props.id} className="block text-sm font-medium">
        {label}
      </label>
      <Input {...props} required aria-describedby={hint ? `${props.id}-hint` : undefined} className="mt-1 h-12 text-base md:text-base" />
      {hint ? (
        <p id={`${props.id}-hint`} className="mt-1 text-sm text-muted-foreground">
          {hint}
        </p>
      ) : null}
    </div>
  )
}

function ErrorText({ state, children }: { state: EmailState; children?: React.ReactNode }) {
  return state && !state.ok ? (
    <p role="alert" className="text-sm font-medium text-destructive">
      {state.error} {children}
    </p>
  ) : null
}

export function EmailLoginForm({ next }: { next: string }) {
  const { t } = useI18n()
  const q = `?next=${encodeURIComponent(next)}`
  const [state, action, sending] = useActionState<EmailState, FormData>((prev, fd) => orFailed(t, () => signInEmail(prev, fd), FAILED), null)
  return (
    <form onSubmit={submitKeepingInput(action)} className="grid gap-4">
      <input type="hidden" name="next" value={next} />
      <Field id="email" name="email" type="email" label={t("이메일")} autoComplete="username" />
      <Field id="password" name="password" type="password" label={t("비밀번호")} autoComplete="current-password" />
      <ErrorText state={state}>
        {state && !state.ok && state.unconfirmed ? (
          <Link href={`/signup${q}`} className="underline underline-offset-4">
            {t("회원가입에서 번호 다시 받기")}
          </Link>
        ) : null}
      </ErrorText>
      <Button type="submit" size="cta" className="w-full" disabled={sending} aria-busy={sending || undefined}>
        {t(sending ? "로그인하는 중…" : "이메일로 로그인")}
      </Button>
      <div className="flex flex-wrap justify-between gap-x-4">
        <Link href={`/signup${q}`} className={textLink}>
          {t("회원가입")}
        </Link>
        <Link href={`/login/reset${q}`} className={textLink}>
          {t("비밀번호 찾기")}
        </Link>
      </div>
    </form>
  )
}

/** 회원가입과 비밀번호 찾기. 이메일 → 메일로 받은 번호 + 새 비밀번호, 두 단계가 같다. */
export function EmailCodeForm({ mode, next }: { mode: CodeMode; next: string }) {
  const { t, rich } = useI18n()
  const [sentTo, setSentTo] = useState<string | null>(null)
  const [resent, setResent] = useState(false)
  const [sendState, send, sending] = useActionState<EmailState, FormData>(async (_prev, fd) => {
    const result = await orFailed(t, () => sendCode(mode, fd), FAILED)
    if (result?.ok) {
      setResent(fd.has("again"))
      setSentTo(String(fd.get("email")).trim())
    }
    return result
  }, null)
  const [doneState, finish, finishing] = useActionState<EmailState, FormData>((_prev, fd) => orFailed(t, () => finishWithCode(mode, fd), FAILED), null)

  if (!sentTo) {
    return (
      <form onSubmit={submitKeepingInput(send)} className="grid gap-4">
        <Field id="email" name="email" type="email" label={t("이메일")} autoComplete="email" />
        {mode === "signup" ? (
          <label className="flex min-h-11 items-center gap-3 text-[15px]">
            <input type="checkbox" name="over14" required className="size-5 accent-foreground" />
            {t("만 14세 이상이에요")}
          </label>
        ) : null}
        <ErrorText state={sendState} />
        <Button type="submit" size="cta" className="w-full" disabled={sending} aria-busy={sending || undefined}>
          {t(sending ? "보내는 중…" : "확인 번호 받기")}
        </Button>
      </form>
    )
  }

  const resend = () => {
    const fd = new FormData()
    fd.set("email", sentTo)
    fd.set("over14", "on")
    fd.set("again", "1")
    startTransition(() => send(fd))
  }
  return (
    <form onSubmit={submitKeepingInput(finish)} className="grid gap-4">
      <input type="hidden" name="next" value={next} />
      <p role="status" className="text-[15px]">
        {rich(
          resent ? "{email} 앞으로 번호를 다시 보냈어요." : "{email} 앞으로 번호를 보냈어요.",
          { email: sentTo },
          { email: (address) => <strong className="break-all">{address}</strong> },
        )}
      </p>
      {/* 비밀번호 관리 앱이 이메일과 함께 저장하게 폼 안에 둔다 */}
      <input type="email" name="email" value={sentTo} readOnly autoComplete="username" hidden />
      <Field id="code" name="code" label={t("메일로 받은 6자리 번호")} inputMode="numeric" autoComplete="one-time-code" maxLength={12} autoFocus />
      <Field
        id="password"
        name="password"
        type="password"
        label={t(mode === "signup" ? "비밀번호" : "새 비밀번호")}
        hint={t("{n}자 이상. 다른 사이트에서 쓰지 않는 것으로 정해 주세요.", { n: PASSWORD_MIN })}
        minLength={PASSWORD_MIN}
        autoComplete="new-password"
      />
      <ErrorText state={doneState} />
      <Button type="submit" size="cta" className="w-full" disabled={finishing} aria-busy={finishing || undefined}>
        {t(finishing ? "확인하는 중…" : mode === "signup" ? "가입 마치기" : "비밀번호 바꾸고 로그인")}
      </Button>
      <p className="text-sm text-muted-foreground">
        {t("메일이 안 보이면 스팸함도 확인해 주세요.")}{" "}
        {mode === "signup"
          ? rich(
              "이미 가입한 이메일에는 번호가 가지 않아요. 비밀번호를 잊었다면 {link}로 다시 정해 주세요.",
              { link: t("비밀번호 찾기") },
              {
                link: (label) => (
                  <Link href={`/login/reset?next=${encodeURIComponent(next)}`} className="underline underline-offset-4">
                    {label}
                  </Link>
                ),
              },
            )
          : t("가입한 적 없는 이메일에는 번호가 가지 않아요.")}
      </p>
      <ErrorText state={sendState} />
      <div className="flex flex-wrap justify-between gap-x-4">
        <button type="button" onClick={resend} disabled={sending} className={textLink}>
          {t(sending ? "보내는 중…" : "번호 다시 받기")}
        </button>
        <button type="button" onClick={() => setSentTo(null)} className={textLink}>
          {t("이메일 고치기")}
        </button>
      </div>
    </form>
  )
}
