import { NextResponse, type NextRequest } from "next/server"
import { BAYES_C } from "@/config/rating"
import { createAdminClient } from "@/lib/supabase/admin"

// 매일 밤 (vercel.json, 03:00 KST): 분류 평균 m을 다시 계산하고 모든 가게 점수를 새 m으로 갱신한다 (SPEC §11).
// Vercel Cron은 CRON_SECRET이 있으면 "Authorization: Bearer <값>"을 붙여 부른다.
export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 })
  }
  const { data, error } = await createAdminClient().rpc("refresh_score_priors", { p_bayes_c: BAYES_C })
  if (error) {
    console.error("nightly", error)
    return NextResponse.json({ error: "failed" }, { status: 500 })
  }
  return NextResponse.json({ restaurants: data })
}
