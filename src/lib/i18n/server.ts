import "server-only"
import { cookies } from "next/headers"
import { cache } from "react"
import { type Locale, LOCALE_COOKIE, parseLocale } from "@/config/locale"
import { createI18n, type Dict } from "./core"
import { MESSAGES } from "./messages"
import { englishName, englishPlace } from "./names"

const COLUMN = { en: 0, ja: 1, zh: 2, fr: 3 } as const

const DICTS = {} as Partial<Record<Locale, Dict>>
export function dictFor(locale: Locale): Dict {
  if (locale === "ko") return {}
  return (DICTS[locale] ??= Object.fromEntries(Object.entries(MESSAGES).map(([ko, row]) => [ko, row[COLUMN[locale]]])))
}

const same = (s: string) => s

export function i18nFor(locale: Locale) {
  // 가게·동네 이름은 한국어가 아니면 모두 영어로 적는다 (사용자 요청 2026-12-27)
  const latin = locale !== "ko"
  return { ...createI18n(locale, dictFor(locale)), name: latin ? englishName : same, place: latin ? englishPlace : same }
}

/** 지금 요청의 언어 (쿠키) */
export const getLocale = cache(async () => parseLocale((await cookies()).get(LOCALE_COOKIE)?.value))

export const getI18n = cache(async () => i18nFor(await getLocale()))
