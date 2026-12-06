import type { Metadata, Viewport } from "next"
import { cookies } from "next/headers"
import Link from "next/link"
import "pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css"
import "./globals.css"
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
}

async function getTheme() {
  return parseTheme((await cookies()).get(THEME_COOKIE)?.value)
}

export async function generateViewport(): Promise<Viewport> {
  return { themeColor: THEME_COLOR[await getTheme()] }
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
        <header className="border-b">
          <nav aria-label="주요 메뉴" className="mx-auto flex h-14 max-w-5xl items-center gap-1 px-4">
            <Link href="/" className="mr-auto inline-flex h-11 items-center rounded-md text-[17px] font-bold tracking-tight focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none">
              {SITE_NAME}
            </Link>
            <HeaderLink href="/add">가게 등록</HeaderLink>
            {userId ? <HeaderLink href="/me">내 평가</HeaderLink> : <HeaderLink href="/login">로그인</HeaderLink>}
            <ThemeToggle initial={theme} />
          </nav>
        </header>
        <main id="main" className="flex-1">
          {children}
        </main>
        <footer className="border-t bg-muted">
          <div className="mx-auto max-w-5xl space-y-1 px-4 py-6 text-sm text-muted-foreground">
            <p>점수는 맛만 반영합니다. 서비스·웨이팅·분위기는 점수가 아니라 태그로 따로 보여 줍니다.</p>
            <p>가게 점수는 유효한 평가만 모아, 평가가 적은 가게가 튀지 않도록 분류 평균 쪽으로 당겨 계산합니다.</p>
            {CONTACT_EMAIL ? (
              <p>
                가게 정보 정정·문의:{" "}
                <a className="underline underline-offset-4 hover:text-foreground" href={`mailto:${CONTACT_EMAIL}`}>
                  {CONTACT_EMAIL}
                </a>
              </p>
            ) : null}
          </div>
        </footer>
        <Toaster position="top-center" />
      </body>
    </html>
  )
}

function HeaderLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      className="inline-flex h-11 items-center rounded-md px-3 text-[15px] font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none active:translate-y-px"
    >
      {children}
    </Link>
  )
}
