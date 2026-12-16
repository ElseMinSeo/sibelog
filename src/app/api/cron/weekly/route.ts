import { NextResponse, type NextRequest } from "next/server"
import { BAYES_C } from "@/config/rating"
import { createAdminClient } from "@/lib/supabase/admin"

// 매주 목요일 02:00 KST (vercel.json): 분류 평균 m을 다시 계산하고, 그 주에 들어온 평가까지 모든 가게 점수를 갱신한다 (SPEC §6, §11).
// Vercel Cron은 CRON_SECRET이 있으면 "Authorization: Bearer <값>"을 붙여 부른다.
export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 })
  }
  const { data, error } = await createAdminClient().rpc("refresh_score_priors", { p_bayes_c: BAYES_C })
  if (error) {
    console.error("weekly scores", error)
    return NextResponse.json({ error: "failed" }, { status: 500 })
  }
  return NextResponse.json({ restaurants: data })
}
