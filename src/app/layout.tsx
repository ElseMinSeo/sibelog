import type { Metadata, Viewport } from "next"
import Link from "next/link"
import "pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css"
import "./globals.css"
import { BrandMark } from "@/components/brand-mark"
import { LanguageSelect } from "@/components/language-select"
import { BottomTabs, HeaderNav, HereLink } from "@/components/nav-links"
import { ServiceWorker } from "@/components/service-worker"
import { SiteHeader } from "@/components/site-header"
import { ThemeToggle } from "@/components/theme-toggle"
import { Toaster } from "@/components/ui/sonner"
import { LOCALE_TAG } from "@/config/locale"
import { SCORE_SCHEDULE } from "@/config/rating"
import { CONTACT_EMAIL, SITE_DESCRIPTION, SITE_NAME } from "@/config/site"
import { THEME_COLOR } from "@/config/theme"
import { getUserId } from "@/lib/auth"
import { I18nProvider } from "@/lib/i18n/client"
import { dictFor, getI18n } from "@/lib/i18n/server"
import { getTheme } from "@/lib/theme"
import { cn } from "@/lib/utils"

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n()
  const name = t(SITE_NAME)
  return {
    metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"),
    title: { default: name, template: `%s | ${name}` },
    description: t(SITE_DESCRIPTION),
    // 홈 화면에 추가 (아이폰). 안드로이드는 app/manifest.ts
    appleWebApp: { capable: true, title: name, statusBarStyle: "default" },
  }
}

export async function generateViewport(): Promise<Viewport> {
  // cover: 아이폰 홈 표시줄·노치 자리까지 그리고, 아래 탭 막대가 env(safe-area-inset-*)로 비켜 선다
  return { themeColor: THEME_COLOR[await getTheme()], viewportFit: "cover" }
}

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const [userId, theme, { t, locale }] = await Promise.all([getUserId(), getTheme(), getI18n()])
  return (
    <html lang={LOCALE_TAG[locale]} className={cn("h-full antialiased", theme === "night" && "dark")}>
      <body className="flex min-h-full flex-col">
        <I18nProvider locale={locale} dict={dictFor(locale)}>
          <a
            href="#main"
            className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-background focus:px-3 focus:py-2 focus:ring-2 focus:ring-ring"
          >
            {t("본문으로 건너뛰기")}
          </a>
          <SiteHeader>
            <nav aria-label={t("주요 메뉴")} className="mx-auto flex h-14 max-w-6xl items-center gap-1 px-4 md:px-6">
              <Link
                href="/"
                translate="no"
                className="mr-auto inline-flex h-11 items-center gap-2 rounded-md text-xl font-bold tracking-tight focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
              >
                <BrandMark className="size-5" />
                {t(SITE_NAME)}
              </Link>
              <HeaderNav loggedIn={Boolean(userId)} />
              <LanguageSelect />
              <ThemeToggle initial={theme} />
            </nav>
          </SiteHeader>
          <main id="main" className="flex-1">
            {children}
          </main>
          <footer className="border-t bg-muted">
            <div className="mx-auto grid max-w-6xl gap-8 px-4 pt-8 pb-10 text-sm text-muted-foreground md:grid-cols-[minmax(0,1fr)_auto] md:gap-16 md:px-6 md:pt-10">
              <div className="space-y-1">
                <p className="mb-3 flex items-center gap-2 text-base font-bold tracking-tight text-foreground" translate="no">
                  <BrandMark className="size-4" />
                  {t(SITE_NAME)}
                </p>
                <p>{t("점수는 맛만 반영합니다. 서비스·웨이팅·분위기는 점수가 아니라 태그로 따로 보여 줍니다.")}</p>
                <p>
                  {t(
                    "가게 점수는 유효한 평가만 모아, 평가가 적은 가게가 튀지 않도록 분류 평균 쪽으로 당겨 계산합니다. 점수는 {when}에 한꺼번에 새로 매깁니다.",
                    { when: t(SCORE_SCHEDULE) },
                  )}
                </p>
              </div>
              <nav aria-label={t("꼬리말 메뉴")}>
                <ul className="flex flex-wrap gap-x-5 md:flex-col md:gap-0">
                  <FooterLink href="/search">{t("가게 찾기")}</FooterLink>
                  <FooterLink href="/add">{t("가게 등록하기")}</FooterLink>
                  <FooterLink href={userId ? "/me" : "/login"}>{t(userId ? "내 평가" : "로그인")}</FooterLink>
                  {CONTACT_EMAIL ? (
                    <FooterLink href={`mailto:${CONTACT_EMAIL}`}>
                      {t("가게 정보 정정·문의")} <span className="ml-1 text-foreground/80">{CONTACT_EMAIL}</span>
                    </FooterLink>
                  ) : null}
                </ul>
              </nav>
            </div>
          </footer>
          <BottomTabs loggedIn={Boolean(userId)} />
          <Toaster position="top-center" />
          <ServiceWorker />
        </I18nProvider>
      </body>
    </html>
  )
}

function FooterLink({ href, children }: { href: string; children: React.ReactNode }) {
  const className =
    "inline-flex min-h-11 items-center underline-offset-4 transition-colors duration-150 hover:text-foreground hover:underline focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none md:min-h-9"
  return (
    <li>
      {href.startsWith("mailto:") ? (
        <a href={href} className={className}>
          {children}
        </a>
      ) : (
        <HereLink href={href} className={className}>
          {children}
        </HereLink>
      )}
    </li>
  )
}
