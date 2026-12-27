import { readFile } from "node:fs/promises"
import { join } from "node:path"
import { ImageResponse } from "next/og"
import { SITE_NAME } from "@/config/site"
import { REWARD_NAMES, TIER_NAMES, TIERS_ENABLED } from "@/config/tiers"
import { getUserId } from "@/lib/auth"
import { getLocale, i18nFor } from "@/lib/i18n/server"
import { distributionRows } from "@/lib/rating/format"
import { createAdminClient } from "@/lib/supabase/admin"
import { loadReport } from "@/lib/tier-server"

// 입맛 리포트 공유 카드 (TIERS.md §5-3). 인스타 피드 4:5. 본인만 받는다.
// 글꼴 파일은 next.config.ts의 outputFileTracingIncludes로 배포에 함께 싣는다.
const FONT_DIR = "node_modules/pretendard/dist/web/static/woff-subset"
let fontCache: Promise<Buffer[]> | undefined
const loadFonts = () =>
  // 파일 이름을 글자 그대로 써야 배포 묶음에 두 굵기만 들어간다 (틀로 만들면 폴더 전체 3MB가 딸려 간다)
  (fontCache ??= Promise.all(
    [`${FONT_DIR}/Pretendard-Regular.subset.woff`, `${FONT_DIR}/Pretendard-Bold.subset.woff`].map((f) => readFile(join(process.cwd(), f))),
  ))

// 밤 테마 색 (globals.css .dark). 점수 막대만 강조색
const C = { bg: "#0E121A", fg: "#EEE8DC", muted: "#9DA3B0", card: "#161B25", border: "#283041", score: "#F4B04F" }

export async function GET() {
  if (!TIERS_ENABLED) return new Response(null, { status: 404 })
  const userId = await getUserId()
  if (!userId) return new Response(null, { status: 401 })
  const admin = createAdminClient()
  const { data: unlocked } = await admin
    .from("reward_unlocks")
    .select("reward")
    .eq("user_id", userId)
    .eq("reward", "mini_report")
    .maybeSingle()
  if (!unlocked) return new Response(null, { status: 403 })

  const [report, me, reviews, [regular, bold]] = await Promise.all([
    loadReport(admin, userId),
    admin.from("users").select("nickname, tier").eq("id", userId).single(),
    admin.from("reviews").select("taste_score").eq("user_id", userId).eq("is_valid", true).eq("is_hidden", false),
    loadFonts(),
  ])
  if (me.error || reviews.error) return new Response(null, { status: 500 })

  const dist = [0, 0, 0, 0, 0, 0]
  for (const r of reviews.data) dist[r.taste_score] += 1
  const rows = distributionRows(dist)
  const max = Math.max(1, ...rows.map((r) => r.count))
  const locale = await getLocale()
  // 카드 글꼴(Pretendard)에 일본어·중국어 글자가 모자라 두 언어는 영어로 그린다
  const { t, tx, nick, dec } = i18nFor(locale === "ja" || locale === "zh" ? "en" : locale)
  const salt = report.saltiness === null ? null : Math.abs(report.saltiness).toFixed(1)

  return new ImageResponse(
    (
      <div style={{ display: "flex", flexDirection: "column", width: "100%", height: "100%", padding: 88, background: C.bg, color: C.fg }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", fontSize: 34 }}>
          <span style={{ fontWeight: 700 }}>{t(SITE_NAME)}</span>
          <span style={{ color: C.muted }}>{t(REWARD_NAMES.mini_report)}</span>
        </div>
        <div style={{ display: "flex", marginTop: 96, fontSize: 40, color: C.muted }}>
          {nick(me.data.nickname)}
          {me.data.tier >= 2 ? ` · ${t(TIER_NAMES[me.data.tier])}` : ""}
        </div>
        {salt === null ? (
          <div style={{ display: "flex", marginTop: 24, fontSize: 64, fontWeight: 700, lineHeight: 1.25 }}>{t("아직 견줄 가게가 없어요")}</div>
        ) : salt === "0.0" ? (
          <div style={{ display: "flex", marginTop: 24, fontSize: 80, fontWeight: 700, lineHeight: 1.2 }}>{t("다른 사람과 거의 같게 줘요")}</div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", marginTop: 24, lineHeight: 1.15 }}>
            <span style={{ fontSize: 48, color: C.muted }}>{t("다른 사람보다 평균")}</span>
            <span style={{ fontSize: 112, fontWeight: 700 }}>{t(report.saltiness! < 0 ? "{v}점 짜게 줘요" : "{v}점 후하게 줘요", { v: dec(salt) })}</span>
          </div>
        )}

        <div style={{ display: "flex", flexDirection: "column", marginTop: 80, gap: 18 }}>
          {rows.map((r) => (
            <div key={r.score} style={{ display: "flex", alignItems: "center", gap: 24, fontSize: 32, color: C.muted }}>
              <span style={{ width: 64, textAlign: "right" }}>{t("{n}점", { n: r.score })}</span>
              <div style={{ display: "flex", flex: 1, height: 28, background: C.border }}>
                <div style={{ width: `${(r.count / max) * 100}%`, height: "100%", background: C.score }} />
              </div>
              <span style={{ width: 64, textAlign: "right" }}>{r.count}</span>
            </div>
          ))}
        </div>

        {report.topTags.length ? (
          <div style={{ display: "flex", flexWrap: "wrap", gap: 16, marginTop: 64 }}>
            {report.topTags.map((tag) => (
              <span key={tag} style={{ display: "flex", padding: "12px 24px", fontSize: 32, border: `2px solid ${C.border}`, background: C.card }}>
                {tx(tag)}
              </span>
            ))}
          </div>
        ) : null}

        <div style={{ display: "flex", marginTop: "auto", fontSize: 28, color: C.muted }}>
          {t("맛 하나만 0~5점으로 매기는 식당 평가")} · {t(SITE_NAME)}
        </div>
      </div>
    ),
    {
      width: 1080,
      height: 1350,
      fonts: [
        { name: "Pretendard", data: regular, weight: 400, style: "normal" },
        { name: "Pretendard", data: bold, weight: 700, style: "normal" },
      ],
      headers: { "cache-control": "private, no-store" },
    },
  )
}
