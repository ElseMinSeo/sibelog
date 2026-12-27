// 화면 언어 (사용자 요청 2026-12-27). 한국어가 기본이고, 고른 언어는 테마처럼 쿠키에 적는다 (주소는 그대로).
// shortcut: 주소가 언어마다 다르지 않아 검색 엔진에는 한국어만 보인다. 외국어 검색 유입이 필요해지면 /en 같은 주소로 나눈다.

/** 이름은 그 언어로 적는다 (고르는 사람이 읽을 수 있게) */
export const LOCALES = { ko: "한국어", en: "English", ja: "日本語", zh: "简体中文", fr: "Français" } as const
export type Locale = keyof typeof LOCALES

export const LOCALE_COOKIE = "lang"
export const LOCALE_COOKIE_MAX_AGE = 60 * 60 * 24 * 365

/** <html lang>, 숫자·날짜·복수형 규칙 */
export const LOCALE_TAG: Record<Locale, string> = { ko: "ko", en: "en", ja: "ja", zh: "zh-CN", fr: "fr" }

/** 쿠키가 없거나 모르는 값이면 한국어 */
export function parseLocale(value: string | undefined): Locale {
  return value !== undefined && Object.hasOwn(LOCALES, value) ? (value as Locale) : "ko"
}
