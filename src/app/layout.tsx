import type { Metadata, Viewport } from "next"
import { cookies } from "next/headers"
import Link from "next/link"
import "pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css"
import "./globals.css"
import { BottomTabs, HeaderNav } from "@/components/nav-links"
import { SiteHeader } from "@/components/site-header"
import { ThemeToggle } from "@/components/theme-toggle"
import { Toaster } from "@/components/ui/sonner"
import { CONTACT_EMAIL, SITE_DESCRIPTION, SITE_NAME } from "@/config/site"
import { parseTheme, THEME_COLOR, THEME_COOKIE } from "@/config/theme"
import { getUserId } from "@/lib/auth"
import { cn } from "@/lib/utils"

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"),
  title: { default: SITE_NAME, template: `%s | ${SITE_NAME}` },
  description: SITE_DESCRIPTION,
  // 홈 화면에 추가 (아이폰). 안드로이드는 app/manifest.ts
  appleWebApp: { capable: true, title: SITE_NAME, statusBarStyle: "default" },
}

async function getTheme() {
  return parseTheme((await cookies()).get(THEME_COOKIE)?.value)
}

export async function generateViewport(): Promise<Viewport> {
  // cover: 아이폰 홈 표시줄·노치 자리까지 그리고, 아래 탭 막대가 env(safe-area-inset-*)로 비켜 선다
  return { themeColor: THEME_COLOR[await getTheme()], viewportFit: "cover" }
}

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const [userId, theme] = await Promise.all([getUserId(), getTheme()])
  return (
    <html lang="ko" className={cn("h-full antialiased", theme === "night" && "dark")}>
      <body className="flex min-h-full flex-col">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-background focus:px-3 focus:py-2 focus:ring-2 focus:ring-ring"
        >
          본문으로 건너뛰기
        </a>
        <SiteHeader>
          <nav aria-label="주요 메뉴" className="mx-auto flex h-14 max-w-6xl items-center gap-1 px-4 md:px-6">
            <Link
              href="/"
              translate="no"
              className="mr-auto inline-flex h-11 items-center rounded-md text-[18px] font-bold tracking-tight focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
            >
              {SITE_NAME}
            </Link>
            <HeaderNav loggedIn={Boolean(userId)} />
            <ThemeToggle initial={theme} />
          </nav>
        </SiteHeader>
        <main id="main" className="flex-1">
          {children}
        </main>
        <footer className="border-t bg-muted">
          <div className="mx-auto max-w-6xl space-y-1 px-4 py-8 text-sm text-muted-foreground md:px-6">
            <p>점수는 맛만 반영합니다. 서비스·웨이팅·분위기는 점수가 아니라 태그로 따로 보여 줍니다.</p>
            <p>가게 점수는 유효한 평가만 모아, 평가가 적은 가게가 튀지 않도록 분류 평균 쪽으로 당겨 계산합니다.</p>
            {CONTACT_EMAIL ? (
              <p>
                가게 정보 정정·문의:{" "}
                <a className="underline underline-offset-4 transition-colors duration-150 hover:text-foreground" href={`mailto:${CONTACT_EMAIL}`}>
                  {CONTACT_EMAIL}
                </a>
              </p>
            ) : null}
          </div>
        </footer>
        <BottomTabs loggedIn={Boolean(userId)} />
        <Toaster position="top-center" />
      </body>
    </html>
  )
}

