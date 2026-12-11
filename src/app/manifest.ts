import type { MetadataRoute } from "next"
import { SITE_DESCRIPTION, SITE_NAME } from "@/config/site"
import { THEME_COLOR } from "@/config/theme"

// 홈 화면에 추가 (안드로이드·데스크톱 크롬). 아이콘은 public/icons, 원본 그림은 src/app/icon.svg.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: SITE_NAME,
    short_name: SITE_NAME,
    description: SITE_DESCRIPTION,
    lang: "ko",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: THEME_COLOR.night,
    theme_color: THEME_COLOR.night,
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  }
}
