import "server-only"
import { cache } from "react"
import { createClient } from "@/lib/supabase/server"
import type { Theme } from "@/config/theme"
import { exposureOf, pickByExposure } from "@/lib/exposure"
import { categoriesNamed, koreanQuery, latinFilters } from "@/lib/i18n/query"
import { getI18n } from "@/lib/i18n/server"
import type { Tag, TagCount } from "@/lib/rating/tags"

// 화면에서 읽는 데이터. 모두 사용자 권한(RLS)으로 읽는다. 쓰기는 각 actions.ts에서.

export type Category = {
  id: number
  name: string
  parent_id: number | null
  sort_order: number
  /** 밤·낮 테마별 홈 노출 단계 (맨 위 분류에만 쓴다, src/lib/exposure.ts) */
  day_exposure: number
  night_exposure: number
}

export const getCategories = cache(async (): Promise<Category[]> => {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from("categories")
    .select("id, name, parent_id, sort_order, day_exposure, night_exposure")
    .order("sort_order")
  if (error) throw error
  return data
})

export const getTags = cache(async (): Promise<Tag[]> => {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from("tags")
    .select("id, label, axis, polarity, is_reason, category_id, sort_order")
    .order("sort_order")
  if (error) throw error
  return data
})

export const getRestaurant = cache(async (id: number) => {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from("restaurants")
    .select(
      "id, slug, name, address, district, region, lat, lng, business_status, source, price_band, branch_of, merged_into, category_id, categories(id, name, parent_id), restaurant_scores(review_count, raw_mean, bayesian_score, dist_0, dist_1, dist_2, dist_3, dist_4, dist_5, revisit_rate)",
    )
    .eq("id", id)
    .maybeSingle()
  if (error) throw error
  if (!data) return null
  const s = data.restaurant_scores
  return {
    ...data,
    score: {
      reviewCount: s?.review_count ?? 0,
      bayesian: s?.bayesian_score ?? null,
      dist: s ? [s.dist_0, s.dist_1, s.dist_2, s.dist_3, s.dist_4, s.dist_5] : [0, 0, 0, 0, 0, 0],
      revisitRate: s?.revisit_rate ?? null,
    },
  }
})

export type RestaurantDetail = NonNullable<Awaited<ReturnType<typeof getRestaurant>>>

export async function getSlugById(id: number) {
  const supabase = await createClient()
  const { data } = await supabase.from("restaurants").select("slug").eq("id", id).maybeSingle()
  return data?.slug ?? null
}

/** 가게 화면 평가 목록: 한 번에 50개, "더 보기"마다 50개씩 (최대 20번, 1,000개). */
export const REVIEW_PAGE = 50
export const REVIEW_MAX_PAGES = 20

/** 최근 평가 pages×50개와, 목록에 보일 평가 전체 수. */
export async function getReviews(restaurantId: number, pages = 1) {
  const supabase = await createClient()
  const { data, count, error } = await supabase
    .from("reviews")
    .select(
      "id, user_id, taste_score, comment, revisit_intent, receipt_verified, created_at, updated_at, users(nickname, tier), review_tags(tag_id)",
      { count: "exact" },
    )
    .eq("restaurant_id", restaurantId)
    .eq("is_hidden", false)
    .order("updated_at", { ascending: false })
    .order("id", { ascending: false }) // 같은 시각이면 순서가 매번 같게 (더 보기 때 겹치거나 빠지지 않게)
    .limit(REVIEW_PAGE * pages)
  if (error) throw error
  // 목록에 보일 평가 가운데 영수증으로 인증된 수 (표시만, 점수에는 닿지 않는다)
  const { count: verified, error: verifiedError } = await supabase
    .from("reviews")
    .select("id", { count: "exact", head: true })
    .eq("restaurant_id", restaurantId)
    .eq("is_hidden", false)
    .eq("receipt_verified", true)
  if (verifiedError) throw verifiedError
  return { rows: data, total: count ?? data.length, verified: verified ?? 0 }
}

export async function getTagCounts(restaurantId: number): Promise<TagCount[]> {
  const supabase = await createClient()
  const { data, error } = await supabase.rpc("restaurant_tag_counts", { p_restaurant_id: restaurantId })
  if (error) throw error
  return data
}

export async function getMyReview(userId: string, restaurantId: number) {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from("reviews")
    .select(
      "id, taste_score, value_score, revisit_intent, comment, is_hidden, review_tags(tag_id), receipts(status, visit_date, reject_reason, created_at)",
    )
    .eq("user_id", userId)
    .eq("restaurant_id", restaurantId)
    .order("created_at", { referencedTable: "receipts", ascending: false })
    .maybeSingle()
  if (error) throw error
  if (!data) return null
  // 영수증은 거절된 기록까지 여러 장일 수 있다. 화면에는 가장 최근 것만.
  const { receipts, ...review } = data
  return { ...review, receipt: receipts[0] ?? null }
}

const LIST_COLUMNS = "id, slug, name, region, district, category_name, price_band, review_count, bayesian_score, business_status"

/**
 * 검색: 낱말마다 이름·주소·분류 중 하나에 들어 있어야 한다. 폐업한 가게도 찾되(지난 평가를 보려는 사람) 뒤로 보낸다.
 * shortcut: LIKE 검색이라 가게가 수십만 곳이 되면 느려진다. 그때 전문 검색 인덱스를 붙인다.
 */
export const SEARCH_LIMIT = 50

/** 검색: 한 번에 50곳, "더 보기"마다 50곳씩 (최대 40번, 2,000곳). */
export const SEARCH_MAX_PAGES = 40

export async function searchRestaurants(typed: string, pages = 1) {
  const [{ locale, tx }, categories] = await Promise.all([getI18n(), getCategories()])
  // 다른 언어 화면: 화면에 보인 영어 동네·분류 이름을 한국어로 되돌리고, 로마자 낱말은 한글 이름에서도 찾는다
  const foreign = locale !== "ko"
  const query = foreign
    ? koreanQuery(typed, { categories, places: (await browseCounts()).regions.flatMap((r) => [r.name, r.district ?? r.name]), tx })
    : typed
  // PostgREST 필터 문법에 쓰이는 글자(쉼표, 괄호, 별표 등)와 LIKE 와일드카드는 뺀다
  const words = query
    .replace(/[%_,()*\\:."'`]/g, " ")
    .split(/\s+/)
    .filter((w) => (foreign ? /[\p{L}\p{N}]/u.test(w) : w))
    .slice(0, 4)
  if (words.length === 0) return { rows: [], total: 0 }

  const supabase = await createClient()
  let q = supabase.from("restaurant_list").select(LIST_COLUMNS, { count: "exact" })
  for (const w of words) {
    const catIds = categories.filter((c) => c.name.includes(w)).map((c) => c.id)
    if (foreign) catIds.push(...categoriesNamed(w, categories, tx))
    const childIds = categories.filter((c) => c.parent_id !== null && catIds.includes(c.parent_id)).map((c) => c.id)
    const ids = [...catIds, ...childIds]
    const ors = [`name.ilike.%${w}%`, `address.ilike.%${w}%`]
    if (ids.length) ors.push(`category_id.in.(${ids.join(",")})`)
    if (foreign) ors.push(...latinFilters(w, words.length))
    q = q.or(ors.join(","))
  }
  const { data, count, error } = await q
    .order("business_status", { ascending: false }) // 'open' > 'closed'
    .order("bayesian_score", { ascending: false, nullsFirst: false })
    .order("review_count", { ascending: false })
    .order("id") // 점수가 같으면(평가 없는 가게 대부분) 순서가 매번 같게
    .limit(SEARCH_LIMIT * pages)
  if (error) throw error
  return { rows: data, total: count ?? data.length }
}

/**
 * 홈 추천 두 목록: "점수 높은 가게"(점수 순)와 "첫 평가를 기다리는 가게"(직접 등록한 가게·새 가게 순).
 * 분류마다 몇 곳씩 넣을지는 지금 테마의 노출 단계로 정한다 (src/lib/exposure.ts). 돈은 순서에 닿지 않는다 (SPEC §12).
 */
export async function homePicks(theme: Theme, topCount = 10, unratedCount = 6) {
  const supabase = await createClient()
  const [categories, { data, error }] = await Promise.all([
    getCategories(),
    supabase.rpc("home_candidates", { p_per_category: Math.max(topCount, unratedCount) }),
  ])
  if (error) throw error
  const level = new Map(categories.map((c) => [c.id, exposureOf(c, theme)]))
  const pick = (rows: typeof data, n: number) => pickByExposure(rows, (r) => r.top_category_id, (g) => level.get(g) ?? 2, n)
  return { top: pick(data.filter((r) => r.rated), topCount), unrated: pick(data.filter((r) => !r.rated), unratedCount) }
}

export type RestaurantListItem = Awaited<ReturnType<typeof searchRestaurants>>["rows"][number]

export type BrowseCount = { district: string | null; name: string; count: number }

/**
 * 홈 "동네로 찾기"·"종류로 찾기": 영업 중인 가게 수. 동네는 많은 순, 종류는 정해 둔 순서.
 * 홈은 이 값으로 "영업 중인 가게 N곳"과 두 목록을 함께 그린다. 한 요청 안에서 여러 번 불러도 한 번만 읽는다.
 */
export const browseCounts = cache(async () => {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from("browse_counts")
    .select("kind, district, name, restaurant_count, sort_order")
    .order("sort_order")
    .order("restaurant_count", { ascending: false })
    .order("name")
  if (error) throw error
  const pick = (kind: string): BrowseCount[] =>
    data.filter((r) => r.kind === kind).map((r) => ({ district: r.district, name: r.name ?? "", count: r.restaurant_count ?? 0 }))
  return { regions: pick("region"), categories: pick("category") }
})
