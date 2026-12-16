import { execFileSync } from "node:child_process"
import { randomUUID } from "node:crypto"
import { createServerClient } from "@supabase/ssr"
import { createClient } from "@supabase/supabase-js"
import type { BrowserContext } from "@playwright/test"
import type { Database } from "../../src/lib/database.types"

// e2e 준비: 로컬 Supabase에 직접 사용자·가게·평가를 만든다. 실제 카카오 로그인은 거치지 않는다.

const url = process.env.NEXT_PUBLIC_SUPABASE_URL!
const publishable = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!
const DB_URL = process.env.E2E_DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres"

if (!url.includes("127.0.0.1") && !url.includes("localhost")) {
  throw new Error("e2e는 로컬 Supabase에서만 돌린다 (운영 DB에 테스트 데이터를 만들지 않게)")
}

export const admin = createClient<Database>(url, process.env.SUPABASE_SECRET_KEY!, {
  auth: { persistSession: false, autoRefreshToken: false },
})

/** e2e가 만든 가게 주소 끝에 붙인다. 다음 실행 전에 이 표시로 지운다 (global-setup.ts). */
export const E2E_MARK = "(e2e)"

/** 이번 실행만의 꼬리표. 다른 테스트의 데이터와 이름이 겹치지 않게. */
export const tag = () => randomUUID().slice(0, 6)

export async function createUser() {
  const email = `e2e-${randomUUID()}@test.local`
  const password = `pw-${randomUUID()}`
  const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true })
  if (error) throw error
  return { id: data.user.id, email, password }
}

/** 브라우저에 로그인 쿠키를 넣는다 (앱이 쓰는 @supabase/ssr 쿠키 형식 그대로). */
export async function loginAs(context: BrowserContext, user: { email: string; password: string }) {
  const jar = new Map<string, string>()
  const supabase = createServerClient(url, publishable, {
    cookies: {
      getAll: () => [...jar].map(([name, value]) => ({ name, value })),
      setAll: (cookies) => cookies.forEach(({ name, value }) => jar.set(name, value)),
    },
  })
  const { error } = await supabase.auth.signInWithPassword(user)
  if (error) throw error
  await context.addCookies([...jar].map(([name, value]) => ({ name, value, domain: "localhost", path: "/", sameSite: "Lax" as const })))
}

export async function makeAdmin(userId: string) {
  if (!/^[0-9a-f-]{36}$/.test(userId)) throw new Error("bad id")
  execFileSync("psql", [DB_URL, "-qc", `insert into private.admins (user_id) values ('${userId}') on conflict do nothing`])
}

export async function categoryId(name: string) {
  const { data, error } = await admin.from("categories").select("id").eq("name", name).not("parent_id", "is", null).single()
  if (error) throw error
  return data.id
}

export async function tagId(label: string) {
  const { data, error } = await admin.from("tags").select("id").eq("label", label).single()
  if (error) throw error
  return data.id
}

type RestaurantInsert = Database["public"]["Tables"]["restaurants"]["Insert"]

export async function createRestaurant(
  input: { name: string; address: string; district: string; region: string; category: string },
  extra: Partial<Pick<RestaurantInsert, "source" | "license_no" | "lat" | "lng" | "business_status" | "price_band" | "created_by">> = {},
) {
  const { data, error } = await admin
    .from("restaurants")
    .insert({
      name: input.name,
      address: `${input.address} ${E2E_MARK}`,
      district: input.district,
      region: input.region,
      category_id: await categoryId(input.category),
      price_band: 2,
      ...extra,
    })
    .select("id, slug")
    .single()
  if (error) throw error
  return data
}

/** 주간 점수 계산이 그 가게에 돈 것처럼 지금 점수를 다시 매긴다. */
export async function applyScores(restaurantId: number) {
  const { error } = await admin.rpc("recompute_restaurant_score", { p_restaurant_id: restaurantId, p_bayes_c: 10 })
  if (error) throw error
}

/** 서버 함수로 바로 평가를 넣고 점수에도 넣는다 (화면을 거치지 않는 준비용). 저장만으로는 점수가 매주 목요일까지 그대로다. */
export async function addReview(userId: string, restaurantId: number, score: number, tagIds: number[], comment?: string) {
  const args = {
    p_user_id: userId,
    p_restaurant_id: restaurantId,
    p_taste_score: score,
    p_value_score: null,
    p_revisit_intent: null,
    p_comment: comment ?? null,
    p_dwell_ms: 5000,
    p_is_valid: tagIds.length > 0,
    p_tag_ids: tagIds,
    p_bayes_c: 10,
  } as unknown as Database["public"]["Functions"]["save_review"]["Args"]
  const { error } = await admin.rpc("save_review", args)
  if (error) throw error
  await applyScores(restaurantId)
}

export async function reviewRow(userId: string, restaurantId: number) {
  const { data, error } = await admin
    .from("reviews")
    .select("id, taste_score, is_valid, dwell_ms, comment")
    .eq("user_id", userId)
    .eq("restaurant_id", restaurantId)
    .single()
  if (error) throw error
  return data
}

export const pathOf = (slug: string, sub = "") => `/r/${encodeURIComponent(slug)}${sub}`
