"use client"

import { Globe } from "lucide-react"
import { useRouter } from "next/navigation"
import { useTransition } from "react"
import { LOCALE_COOKIE, LOCALE_COOKIE_MAX_AGE, LOCALE_TAG, LOCALES } from "@/config/locale"
import { useI18n } from "@/lib/i18n/client"

/**
 * 머리말의 언어 고르기. 지구본 위에 투명한 <select>를 겹쳐, 폰에서는 그 폰의 고르기 창이 뜬다.
 * 테마처럼 쿠키에 적고 서버 화면만 다시 받는다 (페이지 새로고침 없음, 입력 중인 값은 남는다).
 */
export function LanguageSelect() {
  const { t, locale } = useI18n()
  const router = useRouter()
  const [pending, startTransition] = useTransition()

  function change(next: string) {
    document.cookie = `${LOCALE_COOKIE}=${next}; path=/; max-age=${LOCALE_COOKIE_MAX_AGE}; samesite=lax`
    startTransition(() => router.refresh())
  }

  return (
    <span className="relative inline-flex size-11 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground has-focus-visible:ring-3 has-focus-visible:ring-ring/50">
      <Globe aria-hidden className={pending ? "size-5 opacity-50" : "size-5"} />
      <select
        // 지금 언어를 못 읽는 사람도 찾게 영어 이름을 함께 적는다
        aria-label={locale === "en" ? t("언어") : `${t("언어")} (Language)`}
        title={locale === "en" ? t("언어") : `${t("언어")} (Language)`}
        value={locale}
        onChange={(e) => change(e.target.value)}
        className="absolute inset-0 cursor-pointer appearance-none text-base opacity-0"
      >
        {Object.entries(LOCALES).map(([code, name]) => (
          <option key={code} value={code} lang={LOCALE_TAG[code as keyof typeof LOCALE_TAG]} className="bg-popover text-popover-foreground">
            {name}
          </option>
        ))}
      </select>
    </span>
  )
}
