"use client"

import { useEffect, useState } from "react"
import { useFormStatus } from "react-dom"
import { Button } from "@/components/ui/button"
import { LOGIN_PROVIDERS, type LoginProvider } from "@/lib/auth-providers"
import { cn } from "@/lib/utils"
import { signInDemo } from "./actions"

// 각 회사 로그인 버튼 안내(색, 로고, 문구)를 따른다. 로고는 그 회사의 실제 표식.
// 회사 색이라 테마로 뒤집지 않는다. 대신 각 회사가 어두운 바탕용으로 정한 모양을 밤 테마(dark:)에 쓴다.
const STYLE: Record<LoginProvider, string> = {
  kakao: "bg-[#FEE500] text-black/85 hover:bg-[#F5DC00]",
  google:
    "border border-[#747775] bg-white text-[#1F1F1F] hover:bg-[#F8F9FA] dark:border-[#8E918F] dark:bg-[#131314] dark:text-[#E3E3E3] dark:hover:bg-[#1F1F21]",
  apple: "bg-black text-white hover:bg-black/80 dark:bg-white dark:text-black dark:hover:bg-white/85",
}

const COMPANY: Record<LoginProvider, string> = { kakao: "카카오", google: "Google", apple: "Apple" }

function Logo({ provider }: { provider: LoginProvider }) {
  if (provider === "kakao") {
    return (
      <svg aria-hidden viewBox="0 0 24 24" className="size-5" fill="currentColor">
        <path d="M12 3C6.48 3 2 6.48 2 10.78c0 2.77 1.86 5.2 4.66 6.58l-.95 3.48c-.08.3.26.54.52.37l4.15-2.74c.53.06 1.07.09 1.62.09 5.52 0 10-3.48 10-7.78S17.52 3 12 3Z" />
      </svg>
    )
  }
  if (provider === "google") {
    return (
      <svg aria-hidden viewBox="0 0 48 48" className="size-5">
        <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
        <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
        <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
        <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
      </svg>
    )
  }
  return (
    <svg aria-hidden viewBox="0 0 814 1000" className="size-[18px]" fill="currentColor">
      <path d="M788.1 340.9c-5.8 4.5-108.2 62.2-108.2 190.5 0 148.4 130.3 200.9 134.2 202.2-.6 3.2-20.7 71.9-68.7 141.9-42.8 61.6-87.5 123.1-155.5 123.1s-85.5-39.5-164-39.5c-76.5 0-103.7 40.8-165.9 40.8s-105.6-57-155.5-127C46.7 790.7 0 663 0 541.8c0-194.4 126.4-297.5 250.8-297.5 66.1 0 121.2 43.4 162.7 43.4 39.5 0 101.1-46 176.3-46 28.5 0 130.9 2.6 198.3 99.2zm-234-181.5c31.1-36.9 53.1-88.1 53.1-139.3 0-7.1-.6-14.3-1.9-20.1-50.6 1.9-110.8 33.7-147.1 75.8-28.5 32.4-55.1 83.6-55.1 135.5 0 7.8 1.3 15.6 1.9 18.1 3.2.6 8.4 1.3 13.6 1.3 45.4 0 102.5-30.4 135.5-71.3z" />
    </svg>
  )
}

// 누른 뒤 로그인 회사 화면으로 넘어가기까지 1~2초 걸린다. 그동안 폼의 버튼을 모두 막고, 누른 버튼에만 "넘어가는 중"을 적는다.
export function ProviderButton({ provider }: { provider: LoginProvider }) {
  const label = LOGIN_PROVIDERS.find((p) => p.id === provider)!.label
  const { pending, data } = useFormStatus()
  const mine = pending && data?.get("provider") === provider
  return (
    <button
      type="submit"
      name="provider"
      value={provider}
      disabled={pending}
      aria-busy={mine || undefined}
      className={cn(
        "flex h-12 w-full items-center justify-center gap-2 rounded-lg text-base font-semibold transition-colors focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none active:translate-y-px disabled:opacity-60",
        STYLE[provider],
      )}
    >
      <Logo provider={provider} />
      {mine ? `${COMPANY[provider]} 화면으로 넘어가는 중…` : label}
    </button>
  )
}

export function DemoSubmit() {
  const { pending, data } = useFormStatus()
  const mine = pending && !data?.get("provider")
  return (
    <Button type="submit" formAction={signInDemo} size="cta" className="w-full" disabled={pending} aria-busy={mine || undefined}>
      {mine ? "체험 계정 만드는 중…" : "체험 계정으로 로그인"}
    </Button>
  )
}

/**
 * 로그인 회사 화면으로 넘어간 뒤 뒤로 가기로 돌아오면, 브라우저가 페이지를 그때 모습 그대로(버튼이 막힌 채로) 되살린다.
 * 그렇게 되살아나면 폼을 새로 그려 버튼을 다시 누를 수 있게 한다.
 */
export function LoginForm(props: React.ComponentProps<"form">) {
  const [round, setRound] = useState(0)
  useEffect(() => {
    const onShow = (e: PageTransitionEvent) => {
      if (e.persisted) setRound((n) => n + 1)
    }
    window.addEventListener("pageshow", onShow)
    return () => window.removeEventListener("pageshow", onShow)
  }, [])
  return <form key={round} {...props} />
}
