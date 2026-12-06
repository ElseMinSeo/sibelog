// 화면 테마 (사용자 요청 2026-12-06). 밤이 기본. 색 값은 src/app/globals.css.
export type Theme = "night" | "day"

/** 고른 테마를 기억하는 쿠키. 서버가 읽어 첫 화면부터 그 테마로 그린다 (깜빡임 없음). */
export const THEME_COOKIE = "theme"
export const THEME_COOKIE_MAX_AGE = 60 * 60 * 24 * 365

/** 쿠키가 없거나 모르는 값이면 밤 */
export function parseTheme(value: string | undefined): Theme {
  return value === "day" ? "day" : "night"
}

/** 휴대폰 주소창 색 = 각 테마의 바탕색 (globals.css 의 --background) */
export const THEME_COLOR: Record<Theme, string> = { night: "#0E121A", day: "#F1EDE5" }
