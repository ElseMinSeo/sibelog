"use client"

import { Moon, Sun } from "lucide-react"
import { useRouter } from "next/navigation"
import { useState } from "react"
import { THEME_COLOR, THEME_COOKIE, THEME_COOKIE_MAX_AGE, type Theme } from "@/config/theme"
import { useI18n } from "@/lib/i18n/client"

/**
 * 머리말의 밤/낮 바꾸기 버튼. 쿠키에 적고 <html class="dark"> 를 바로 바꾼다.
 * 그다음 서버 화면만 다시 받아 테마별 홈 추천(src/lib/exposure.ts)을 바꾼다 (페이지 새로고침 없음, 입력 중인 값은 남는다).
 */
export function ThemeToggle({ initial }: { initial: Theme }) {
  const [theme, setTheme] = useState(initial)
  const router = useRouter()
  const { t } = useI18n()
  const next: Theme = theme === "night" ? "day" : "night"
  const label = t(next === "day" ? "낮 테마로 바꾸기" : "밤 테마로 바꾸기")

  function toggle() {
    document.cookie = `${THEME_COOKIE}=${next}; path=/; max-age=${THEME_COOKIE_MAX_AGE}; samesite=lax`
    document.documentElement.classList.toggle("dark", next === "night")
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", THEME_COLOR[next])
    setTheme(next)
    router.refresh()
  }

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={label}
      title={label}
      className="inline-flex size-11 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none active:translate-y-px"
    >
      {next === "day" ? <Sun aria-hidden className="size-5" /> : <Moon aria-hidden className="size-5" />}
    </button>
  )
}
