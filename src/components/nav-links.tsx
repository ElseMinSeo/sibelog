"use client"

import { House, LogIn, Search, SquarePlus, UserRound } from "lucide-react"
import Link from "next/link"
import { usePathname, useSearchParams } from "next/navigation"
import { useI18n } from "@/lib/i18n/client"
import type { Msg } from "@/lib/i18n/core"
import { cn } from "@/lib/utils"

/** tab: 폰 탭 막대는 칸이 좁아 짧은 말을 따로 둔 언어가 있다 */
type Item = { href: string; label: Msg; tab?: Msg; icon: typeof House }

function items(loggedIn: boolean): Item[] {
  return [
    { href: "/", label: "홈", icon: House },
    { href: "/search", label: "검색", tab: "검색##tab", icon: Search },
    { href: "/add", label: "가게 등록", tab: "가게 등록##tab", icon: SquarePlus },
    loggedIn ? { href: "/me", label: "내 평가", icon: UserRound } : { href: "/login", label: "로그인", icon: LogIn },
  ]
}

/** 로그인 링크는 지금 보던 화면(검색어 포함)으로 돌아오게 next를 붙인다 (홈·로그인 화면에서는 붙이지 않는다). */
function linkHref(href: string, here: string) {
  if (href !== "/login" || here === "/" || here.startsWith("/login")) return href
  return `/login?next=${encodeURIComponent(here)}`
}

/** 지금 주소: 경로 + 검색어. 로그인 뒤 돌아올 곳으로 쓴다. */
function useHere() {
  const pathname = usePathname()
  const query = useSearchParams().toString()
  return query ? `${pathname}?${query}` : pathname
}

/** 꼬리말처럼 서버 컴포넌트 안의 링크도 로그인이면 next를 붙이도록 감싼 것. */
export function HereLink({ href, className, children }: { href: string; className?: string; children: React.ReactNode }) {
  return (
    <Link href={linkHref(href, useHere())} className={className}>
      {children}
    </Link>
  )
}

function isCurrent(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`)
}

/** 데스크톱 머리말 메뉴 (폰에서는 아래 탭 막대가 대신한다). 홈은 마크가 맡고, 검색은 가게 상세에서도 바로 가게 둔다. */
export function HeaderNav({ loggedIn }: { loggedIn: boolean }) {
  const { t } = useI18n()
  const pathname = usePathname()
  const here = useHere()
  return (
    <ul className="hidden items-center gap-1 md:flex">
      {items(loggedIn)
        .slice(1)
        .map((it) => (
          <li key={it.href}>
            <Link
              href={linkHref(it.href, here)}
              aria-current={isCurrent(pathname, it.href) ? "page" : undefined}
              className="inline-flex h-11 items-center rounded-md px-3 text-[15px] font-medium text-muted-foreground transition-colors duration-150 hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none active:translate-y-px aria-[current=page]:text-foreground"
            >
              {t(it.label)}
            </Link>
          </li>
        ))}
    </ul>
  )
}

/**
 * 폰 아래 탭 막대: 홈·검색·가게 등록·내 평가(로그인). 가게 상세에서 평가 남기기 막대가 있으면 숨는다 (globals.css).
 * 뒤의 빈칸은 막대가 꼬리말을 가리지 않게 같은 높이를 차지한다.
 */
export function BottomTabs({ loggedIn }: { loggedIn: boolean }) {
  const { t } = useI18n()
  const pathname = usePathname()
  const here = useHere()
  return (
    <>
      <div aria-hidden className="h-[calc(4rem+env(safe-area-inset-bottom))] md:hidden" />
      <nav
        aria-label={t("탭 메뉴")}
        data-tabbar
        className="fixed inset-x-0 bottom-0 z-40 border-t bg-background px-[env(safe-area-inset-left)] pb-[env(safe-area-inset-bottom)] md:hidden"
      >
        <ul className="mx-auto grid h-16 max-w-md grid-cols-4">
          {items(loggedIn).map((it) => {
            const current = isCurrent(pathname, it.href)
            const Icon = it.icon
            return (
              <li key={it.href}>
                <Link
                  href={linkHref(it.href, here)}
                  aria-current={current ? "page" : undefined}
                  className="group flex h-full flex-col items-center justify-center gap-1 text-[12px] font-medium text-muted-foreground transition-colors duration-150 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none focus-visible:ring-inset aria-[current=page]:text-foreground"
                >
                  <Icon
                    aria-hidden
                    strokeWidth={current ? 2.4 : 1.8}
                    className="size-6 transition-transform duration-150 ease-out-soft group-active:scale-90 motion-reduce:transition-none"
                  />
                  <span className={cn(current && "font-semibold")}>{t(it.tab ?? it.label)}</span>
                </Link>
              </li>
            )
          })}
        </ul>
      </nav>
    </>
  )
}
