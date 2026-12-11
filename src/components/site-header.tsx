"use client"

import { usePathname } from "next/navigation"
import { useEffect, useState } from "react"
import { noteNavigation } from "@/lib/nav-history"

/**
 * 위에 붙는 머리말. 폰(768px 미만)에서는 아래로 스크롤하면 숨고 위로 올리면 다시 나온다.
 * 키보드로 머리말 안에 들어오면 늘 보인다. 데스크톱에서는 숨지 않는다 (CSS max-md: 만).
 */
export function SiteHeader({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  // 숨긴 페이지 주소. 다른 페이지로 가면 저절로 다시 보인다.
  const [hiddenOn, setHiddenOn] = useState<string | null>(null)
  const hidden = hiddenOn === pathname

  // 앱 안에서 페이지를 옮겼는지 기록한다 (가게 상세의 '뒤로'가 사이트 밖으로 나가지 않게)
  useEffect(() => {
    noteNavigation(pathname)
  }, [pathname])

  useEffect(() => {
    let last = window.scrollY
    let frame = 0
    function onScroll() {
      if (frame) return
      frame = requestAnimationFrame(() => {
        frame = 0
        const y = window.scrollY
        if (Math.abs(y - last) < 8) return
        setHiddenOn(y > last && y > 64 ? window.location.pathname : null)
        last = y
      })
    }
    window.addEventListener("scroll", onScroll, { passive: true })
    return () => {
      window.removeEventListener("scroll", onScroll)
      cancelAnimationFrame(frame)
    }
  }, [])

  return (
    <header
      data-hidden={hidden}
      onFocusCapture={() => setHiddenOn(null)}
      className="sticky top-0 z-40 border-b bg-background transition-transform duration-300 ease-out-soft motion-reduce:transition-none max-md:data-[hidden=true]:-translate-y-full"
    >
      {children}
    </header>
  )
}
