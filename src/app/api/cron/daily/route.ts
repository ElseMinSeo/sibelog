import { NextResponse, type NextRequest } from "next/server"
import { TIERS_ENABLED } from "@/config/tiers"
import { createAdminClient } from "@/lib/supabase/admin"
import { applyTier, loadTierStats } from "@/lib/tier-server"

// 매일 02:00 KST (vercel.json): 모든 사람의 등급을 다시 본다. T3 판단 조건은 밤에만 판정한다 (TIERS.md §6-2, §13-4).
// 사람은 BATCH명씩 나눠 부른다 (Supabase API는 한 번에 1000줄까지만 돌려준다).
// shortcut: 한 사람씩 판정한다. 사용자가 수만 명이 되어 함수 시간(기본 300초)을 넘기면 여러 번 나눠 부른다.
const BATCH = 500

export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 })
  }
  if (!TIERS_ENABLED) return NextResponse.json({ skipped: "tiers disabled" })
  const admin = createAdminClient()
  let changed = 0
  let failed = 0
  try {
    for (let from = 0; ; from += BATCH) {
      const { data: users, error } = await admin.from("users").select("id").order("id").range(from, from + BATCH - 1)
      if (error) throw error
      if (users.length) {
        for (const row of await loadTierStats(admin, users.map((u) => u.id))) {
          // 한 사람이 실패해도 나머지는 판정한다
          const result = await applyTier(admin, row, true).catch((e) => {
            console.error("daily tier", row.user_id, e)
            failed += 1
            return { changed: false }
          })
          if (result.changed) changed += 1
        }
      }
      if (users.length < BATCH) break
    }
  } catch (e) {
    console.error("daily tiers", e)
    return NextResponse.json({ error: "failed" }, { status: 500 })
  }
  return NextResponse.json({ changed, failed }, { status: failed ? 500 : 200 })
}
