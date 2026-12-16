import "server-only"
import { cookies } from "next/headers"
import { parseTheme, THEME_COOKIE } from "@/config/theme"

/** 지금 요청의 테마 (쿠키). 머리말과 홈 추천 목록이 같이 쓴다. */
export async function getTheme() {
  return parseTheme((await cookies()).get(THEME_COOKIE)?.value)
}
