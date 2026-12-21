import "server-only"
import { type Reward, REWARD_CONFIG, tierConfig, TIERS_ENABLED } from "@/config/tiers"
import type { Database } from "@/lib/database.types"
import type { createAdminClient } from "@/lib/supabase/admin"
import { nextTier, reachedRewards, type TierStats } from "@/lib/tiers"

type Admin = ReturnType<typeof createAdminClient>
export type StatsRow = Database["public"]["Functions"]["tier_stats"]["Returns"][number]

/** 등급 숫자. userIds가 null이면 전원 (밤 판정). */
export async function loadTierStats(admin: Admin, userIds: string[] | null): Promise<StatsRow[]> {
  // 생성된 타입은 인자를 null 불가로 적지만 null(전원)을 보낸다
  const args = { p_user_ids: userIds, p_pair_window: tierConfig.PAIR_WINDOW } as Database["public"]["Functions"]["tier_stats"]["Args"]
  const { data, error } = await admin.rpc("tier_stats", args)
  if (error) throw error
  return data
}

/** 등급을 다시 보고, 열릴 보상을 연다. judge=false(평가 저장 직후)는 T1→T2만, judge=true(밤)는 T2↔T3까지. */
export async function applyTier(admin: Admin, row: StatsRow, judge: boolean): Promise<{ changed: boolean }> {
  const stats: TierStats = row
  const rewards = reachedRewards(stats)
  if (rewards.length) {
    const { error } = await admin
      .from("reward_unlocks")
      .upsert(rewards.map((reward) => ({ user_id: row.user_id, reward })), { onConflict: "user_id,reward", ignoreDuplicates: true })
    if (error) throw error
  }
  const next = nextTier(row.tier, stats, judge)
  if (!next) return { changed: false }
  const { data, error } = await admin.rpc("set_user_tier", {
    p_user_id: row.user_id,
    p_from: row.tier,
    p_to: next.tier,
    p_reason: next.reason,
  })
  if (error) throw error
  return { changed: data === true }
}

/** 평가를 저장한 직후. 실패해도 저장은 된 것이라 기록만 하고 넘어간다 (밤 판정이 다시 본다). */
export async function refreshAfterSave(admin: Admin, userId: string): Promise<void> {
  if (!TIERS_ENABLED) return
  try {
    const [row] = await loadTierStats(admin, [userId])
    if (row) await applyTier(admin, row, false)
  } catch (e) {
    console.error("refreshAfterSave", e)
  }
}

/** 내 평가 화면에 보여 줄 등급·보상 */
export async function loadMyTier(admin: Admin, userId: string) {
  const [row] = await loadTierStats(admin, [userId])
  if (!row) return null
  // 화면을 여는 순간에도 열릴 보상은 연다 (저장 직후 판정이 실패했어도 여기서 따라잡는다)
  await applyTier(admin, row, false)
  const { data: unlockedRows, error } = await admin.from("reward_unlocks").select("reward").eq("user_id", userId)
  if (error) throw error
  const unlocked = new Set(unlockedRows.map((r) => r.reward as Reward))
  const { data: me } = await admin.from("users").select("tier").eq("id", userId).single()
  const tier = me?.tier ?? row.tier

  const report = unlocked.has("mini_report") ? await loadReport(admin, userId) : null
  const impact = unlocked.has("impact_alerts") ? await loadImpact(admin, userId) : null
  const match = unlocked.has("taste_match") ? await loadMatch(admin, userId) : null
  return { tier, stats: row as TierStats, unlocked, full: unlocked.has("full_report"), report, impact, match }
}

export type Report = Awaited<ReturnType<typeof loadReport>>

/** 입맛 리포트: 짠 정도(전체, 대분류별)와 자주 쓴 태그 */
export async function loadReport(admin: Admin, userId: string) {
  const [salt, tags] = await Promise.all([
    admin.rpc("taste_saltiness", { p_user_id: userId }),
    admin
      .from("review_tags")
      .select("tags(label), reviews!inner(user_id, is_valid, is_hidden)")
      .eq("reviews.user_id", userId)
      .eq("reviews.is_valid", true)
      .eq("reviews.is_hidden", false),
  ])
  if (salt.error) throw salt.error
  if (tags.error) throw tags.error
  const overall = salt.data.find((r) => r.top_category_id === null)
  const counts = new Map<string, number>()
  for (const t of tags.data) if (t.tags) counts.set(t.tags.label, (counts.get(t.tags.label) ?? 0) + 1)
  return {
    saltiness: overall && overall.places > 0 ? Number(overall.saltiness) : null,
    byCategory: salt.data
      .filter((r) => r.top_category_id !== null)
      .map((r) => ({ name: r.category_name, saltiness: Number(r.saltiness), places: r.places }))
      .sort((a, b) => b.places - a.places || a.name.localeCompare(b.name, "ko")),
    topTags: [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "ko")).slice(0, REWARD_CONFIG.TOP_TAGS).map(([l]) => l),
  }
}

async function loadImpact(admin: Admin, userId: string) {
  const { data, error } = await admin.rpc("my_impact", { p_user_id: userId, p_days: REWARD_CONFIG.IMPACT_DAYS })
  if (error) throw error
  return { total: data.reduce((n, r) => n + r.views, 0), places: data.slice(0, 3) }
}

async function loadMatch(admin: Admin, userId: string) {
  const { data: peers, error } = await admin.rpc("taste_matches", {
    p_user_id: userId,
    p_min_reviews: REWARD_CONFIG.MATCH_MIN_REVIEWS,
    p_top_tags: REWARD_CONFIG.MATCH_TOP_TAGS,
    p_limit: REWARD_CONFIG.MATCH_PEERS,
  })
  if (error) throw error
  if (!peers.length) return { peers, places: [] }
  const { data: places, error: placeError } = await admin.rpc("taste_match_places", {
    p_user_id: userId,
    p_peer_ids: peers.map((p) => p.user_id),
    p_min_score: REWARD_CONFIG.MATCH_PLACE_MIN_SCORE,
    p_limit: REWARD_CONFIG.MATCH_PLACES,
  })
  if (placeError) throw placeError
  return { peers, places }
}
