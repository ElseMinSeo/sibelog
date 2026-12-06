"use client"

import { Moon, Sun } from "lucide-react"
import { useState } from "react"
import { THEME_COLOR, THEME_COOKIE, THEME_COOKIE_MAX_AGE, type Theme } from "@/config/theme"

/** 머리말의 밤/낮 바꾸기 버튼. 쿠키에 적고 <html class="dark"> 를 바로 바꾼다 (새로고침 없음). */
export function ThemeToggle({ initial }: { initial: Theme }) {
  const [theme, setTheme] = useState(initial)
  const next: Theme = theme === "night" ? "day" : "night"
  const label = next === "day" ? "낮 테마로 바꾸기" : "밤 테마로 바꾸기"

  function toggle() {
    document.cookie = `${THEME_COOKIE}=${next}; path=/; max-age=${THEME_COOKIE_MAX_AGE}; samesite=lax`
    document.documentElement.classList.toggle("dark", next === "night")
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", THEME_COLOR[next])
    setTheme(next)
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
