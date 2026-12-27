"use client"

import { Pause, Play } from "lucide-react"
import { useEffect, useState } from "react"
import { useI18n } from "@/lib/i18n/client"
import type { Msg } from "@/lib/i18n/core"
import { cn } from "@/lib/utils"

// 홈 첫 제목 (2026-12-16 사용자 문구). 4초마다 왼쪽으로 밀려 넘어간다.
// 넘어가는 움직임은 1.2초, 천천히 출발해 가운데서 미끄러지고 부드럽게 멈춘다 (사용자 요청: 묵직하고 부드럽게).
const TITLES: readonly Msg[] = ["한 끼의 가치를 평가하다.", "맛의 본질에 집중하다.", "한 접시를 더 깊이 바라보다."]
const INTERVAL_MS = 4000

/**
 * 세 제목을 한 칸에 겹쳐 두고 하나만 보인다 (가장 긴 제목 높이로 고정돼 넘어갈 때 아래 내용이 들썩이지 않는다).
 * 화면 읽기 프로그램에는 세 문장을 한 번에 읽어 준다. 움직임 줄이기를 켠 사람에게는 첫 제목만 멈춰 보인다.
 * 5초 넘게 저절로 움직이므로 멈춤 단추를 둔다 (WCAG 2.2.2). 마우스를 올려도 멈춘다.
 */
export function HeroTitle({ className }: { className?: string }) {
  const { t } = useI18n()
  const [index, setIndex] = useState(0)
  const [paused, setPaused] = useState(false)
  const [hovered, setHovered] = useState(false)

  useEffect(() => {
    if (paused || hovered || matchMedia("(prefers-reduced-motion: reduce)").matches) return
    const id = setInterval(() => setIndex((i) => (i + 1) % TITLES.length), INTERVAL_MS)
    return () => clearInterval(id)
  }, [paused, hovered])

  return (
    <div className={cn("flex items-start gap-2", className)} onMouseEnter={() => setHovered(true)} onMouseLeave={() => setHovered(false)}>
      <h1 className="min-w-0 flex-1 text-[28px] leading-tight font-bold tracking-tight md:text-[38px]">
        <span className="sr-only">{TITLES.map((title) => t(title)).join(" ")}</span>
        <span aria-hidden className="grid overflow-hidden">
          {TITLES.map((title, i) => {
            const offset = (i - index + TITLES.length) % TITLES.length // 0 지금, 1 다음, 2 방금 지나간 것
            return (
              <span
                key={title}
                className={cn(
                  "col-start-1 row-start-1 text-balance transition-[translate,opacity] duration-[1200ms] ease-[cubic-bezier(0.76,0,0.24,1)] motion-reduce:transition-none",
                  // 한 칸 너비만큼 밀어 두 제목이 겹치지 않게
                  offset === 0 ? "translate-x-0 opacity-100" : offset === 1 ? "translate-x-full opacity-0" : "-translate-x-full opacity-0",
                )}
              >
                {t(title)}
              </span>
            )
          })}
        </span>
      </h1>
      <button
        type="button"
        onClick={() => setPaused((p) => !p)}
        aria-label={t(paused ? "제목 넘기기 다시 시작" : "제목 넘기기 멈추기")}
        className="-mr-2 inline-flex size-11 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none active:translate-y-px motion-reduce:hidden md:mt-1"
      >
        {paused ? <Play aria-hidden className="size-4" /> : <Pause aria-hidden className="size-4" />}
      </button>
    </div>
  )
}
