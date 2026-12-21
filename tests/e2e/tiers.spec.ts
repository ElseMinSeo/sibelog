import { expect, test, type Locator } from "@playwright/test"
import { admin, createRestaurant, createUser, loginAs, makeAdmin, pathOf, tag } from "./helpers"

// 평가자 등급 (docs/TIERS.md). e2e 서버는 PAIR_PROMPT_RATE=1이라 짝 비교 상대가 있으면 늘 묻는다 (playwright.config.ts).

/** 점수와 맛 태그 하나를 고른다. 태그가 없으면 유효 평가가 아니다 (SPEC §4) */
async function pickScore(sheet: Locator, n: number) {
  await sheet.getByRole("group", { name: "맛 점수" }).getByText(String(n), { exact: true }).click()
  await sheet.getByRole("group", { name: /맛 태그/ }).getByRole("checkbox").first().check({ force: true })
}

/** 한국 시간 2026-10-05(월) 정오에서 weeks주 뒤 */
const weekAt = (weeks: number) => new Date(Date.parse("2026-10-05T12:00:00+09:00") + weeks * 7 * 86_400_000).toISOString()

/** 화면을 거치지 않고 유효 평가를 넣는다 (만든 시각을 정해서 "서로 다른 주"를 맞춘다) */
async function seedReviews(userId: string, rows: { restaurantId: number; score: number; at: string }[]) {
  const { data, error } = await admin
    .from("reviews")
    .insert(
      rows.map((r) => ({
        user_id: userId,
        restaurant_id: r.restaurantId,
        taste_score: r.score,
        dwell_ms: 5000,
        is_valid: true,
        created_at: r.at,
        updated_at: r.at,
      })),
    )
    .select("id, taste_score")
  if (error) throw error
  return data
}

const place = (name: string, category: string, price_band = 2) =>
  createRestaurant({ name, address: "서울 마포구 망원동 9", district: "마포구", region: "망원동", category }, { price_band })

async function nicknameOf(userId: string) {
  const { data, error } = await admin.from("users").select("nickname, tier").eq("id", userId).single()
  if (error) throw error
  return data
}

test.describe("짝 비교", () => {
  test("저장 직후 같은 시트에서 묻고 예전 점수는 숨긴다. 고르면 그때 두 점수가 같이 남는다", async ({ page, context }) => {
    const t = tag()
    const before = await place(`전만두${t}`, "만두")
    const now = await place(`새만두${t}`, "만두")
    const user = await createUser()
    await seedReviews(user.id, [{ restaurantId: before.id, score: 1, at: weekAt(0) }])
    await loginAs(context, user)

    await page.goto(pathOf(now.slug, "/review"))
    const sheet = page.getByRole("dialog")
    await pickScore(sheet, 3)
    await page.waitForTimeout(3200) // 유효 평가만 묻는다 (체류 3초)
    await sheet.getByRole("button", { name: "평가 저장하기" }).click()

    await expect(sheet.getByText("평가를 저장했어요.")).toBeVisible()
    await expect(sheet.getByRole("heading", { name: "하나만 더요. 어디가 더 맛있었나요?" })).toBeVisible()
    await expect(sheet.getByText("1점")).toHaveCount(0)
    await expect(sheet.getByRole("button", { name: /방금 평가한 곳/ })).toContainText(`새만두${t}`)
    await sheet.getByRole("button", { name: /전에 평가한 곳/ }).click()
    await expect(sheet).toBeHidden()

    const { data } = await admin.from("pair_comparisons").select("winner, score_a_snapshot, score_b_snapshot, answered_at").eq("user_id", user.id)
    expect(data).toHaveLength(1)
    expect(data![0]).toMatchObject({ winner: "b", score_a_snapshot: 3, score_b_snapshot: 1 })
    expect(data![0].answered_at).not.toBeNull()
  })

  test("건너뛰어도 답으로 남고, 다른 종류뿐이면 묻지 않고 평소처럼 닫힌다", async ({ page, context }) => {
    const t = tag()
    const ramen = await place(`라멘${t}`, "라멘")
    const a = await place(`국밥${t}`, "국밥·탕")
    const b = await place(`냉면${t}`, "냉면·국수")
    const user = await createUser()
    await seedReviews(user.id, [{ restaurantId: ramen.id, score: 2, at: weekAt(0) }])
    await loginAs(context, user)

    // 라멘(일식)만 남긴 사람이 국밥(한식)을 평가: 상대가 없다
    await page.goto(pathOf(a.slug, "/review"))
    let sheet = page.getByRole("dialog")
    await pickScore(sheet, 2)
    await page.waitForTimeout(3200)
    await sheet.getByRole("button", { name: "평가 저장하기" }).click()
    await expect(page.getByText("평가를 저장했어요.")).toBeVisible()
    await expect(sheet).toBeHidden()

    // 냉면(한식): 국밥과 견준다. 건너뛰기
    await page.goto(pathOf(b.slug, "/review"))
    sheet = page.getByRole("dialog")
    await pickScore(sheet, 1)
    await page.waitForTimeout(3200)
    await sheet.getByRole("button", { name: "평가 저장하기" }).click()
    await expect(sheet.getByRole("button", { name: /전에 평가한 곳/ })).toContainText(`국밥${t}`)
    await sheet.getByRole("button", { name: "건너뛰기" }).click()
    await expect(sheet).toBeHidden()

    const { data } = await admin.from("pair_comparisons").select("winner, answered_at").eq("user_id", user.id)
    expect(data).toEqual([{ winner: null, answered_at: expect.any(String) }])
  })
})

test("입문 게이지에서 7번째 유효 평가로 바로 참여자가 되고, 평가 목록·운영자 화면에 보인다", async ({ page, context }) => {
  const t = tag()
  // 4주에 걸친 6건 (한식·일식·양식). 7번째는 빵집이라 짝 비교 상대가 없다
  const cats = ["만두", "국밥·탕", "라멘", "돈가스", "파스타·피자", "버거"]
  const places = await Promise.all(cats.map((c, i) => place(`등급${i}${t}`, c)))
  const bakery = await place(`빵집${t}`, "빵")
  const user = await createUser()
  await seedReviews(
    user.id,
    places.map((p, i) => ({ restaurantId: p.id, score: [1, 2, 2, 3, 1, 0][i], at: weekAt(Math.floor(i / 2) + (i === 5 ? 1 : 0)) })),
  )
  await loginAs(context, user)
  const { nickname } = await nicknameOf(user.id)

  await page.goto("/me")
  const gauge = page.getByRole("region", { name: "참여자까지" })
  await expect(gauge.getByText("7건 중 6건 · 4주 중 4주")).toBeVisible()
  await expect(gauge.getByRole("progressbar", { name: "참여자까지 진행" })).toHaveAttribute("aria-valuenow", "86")
  await expect(gauge.getByText("평가 1건이 더 쌓이면 열려요.")).toBeVisible()
  await expect(gauge.getByText("입맛 리포트 전체판")).toBeVisible()
  // 6건·4주로 열린 보상 셋
  await expect(page.getByRole("heading", { name: "입맛 리포트", exact: true })).toBeVisible()
  await expect(page.getByRole("heading", { name: "내 평가 영향" })).toBeVisible()
  await expect(page.getByRole("heading", { name: "입맛 비슷한 평가자" })).toBeVisible()
  await expect(page.getByText("참여자가 되면 분류별 짠 정도도 볼 수 있어요.")).toBeVisible()

  await page.goto(pathOf(bakery.slug, "/review"))
  const sheet = page.getByRole("dialog")
  await pickScore(sheet, 2)
  await page.waitForTimeout(3200)
  await sheet.getByRole("button", { name: "평가 저장하기" }).click()
  await expect(page.getByText("평가를 저장했어요.")).toBeVisible()
  await expect(page.getByText(`${nickname} · 참여자 ·`)).toBeVisible()

  const { data: history } = await admin.from("tier_history").select("from_tier, to_tier, reason").eq("user_id", user.id)
  expect(history).toEqual([{ from_tier: 1, to_tier: 2, reason: "promote" }])

  await page.goto("/me")
  await expect(page.getByText(`${nickname} · 참여자`, { exact: true })).toBeVisible()
  const list = page.getByRole("region", { name: "평가자까지" })
  await expect(list.getByRole("listitem").filter({ hasText: "유효 평가" })).toContainText("7/20")
  await expect(list.getByRole("listitem").filter({ hasText: "음식 분류" })).toContainText("3/3")
  await expect(list.getByRole("listitem").filter({ hasText: "짝 비교 답이 내 점수와 맞음" })).toContainText("미충족")
  await expect(page.getByRole("heading", { name: "입맛 리포트 전체판" })).toBeVisible()

  await makeAdmin(user.id)
  await page.goto("/admin")
  const log = page.getByRole("region", { name: "등급이 바뀐 기록" })
  await expect(log.getByRole("listitem").filter({ hasText: nickname })).toContainText("입문 → 참여자")
  await expect(log.getByRole("listitem").filter({ hasText: nickname })).toContainText("조건 충족")
})

test("입맛 리포트 카드는 열린 본인만 PNG로 받는다", async ({ page, context, request }) => {
  // 로그인 안 하면 프록시가 /login으로 돌려보낸다 (라우트의 401은 그 뒤의 이중 잠금)
  const anon = await request.get("/me/taste-card", { maxRedirects: 0 })
  expect(anon.status()).toBe(307)
  expect(anon.headers()["location"]).toContain("/login")

  const t = tag()
  const user = await createUser()
  await loginAs(context, user)
  expect((await page.request.get("/me/taste-card")).status()).toBe(403)

  const ps = await Promise.all(["만두", "국밥·탕", "라멘"].map((c, i) => place(`카드${i}${t}`, c)))
  await seedReviews(
    user.id,
    ps.map((p, i) => ({ restaurantId: p.id, score: i, at: weekAt(0) })),
  )
  await page.goto("/me")
  await expect(page.getByRole("button", { name: "카드로 공유" })).toBeEnabled()
  const res = await page.request.get("/me/taste-card")
  expect(res.status()).toBe(200)
  expect(res.headers()["content-type"]).toBe("image/png")
  expect((await res.body()).byteLength).toBeGreaterThan(10_000)
})

test("가게 화면은 탭마다 한 번 세고, 그 가게를 평가한 사람이 연 것은 세지 않는다. 평가한 사람에게 영향으로 보인다", async ({ page, context, browser }) => {
  const t = tag()
  const r = await place(`조회${t}`, "만두")
  const other = await place(`조회옆${t}`, "국밥·탕")
  const views = async () => {
    const { data } = await admin.from("restaurant_views").select("view_count").eq("restaurant_id", r.id)
    return (data ?? []).reduce((n, v) => n + v.view_count, 0)
  }

  const guest = await browser.newContext({ baseURL: "http://localhost:3000" })
  const tab = await guest.newPage()
  const sent = (p: typeof tab) => p.waitForResponse((res) => res.url().endsWith("/api/view") && res.status() === 204)
  await Promise.all([sent(tab), tab.goto(pathOf(r.slug))])
  expect(await views()).toBe(1)
  await tab.reload()
  await tab.waitForLoadState("networkidle")
  expect(await views()).toBe(1) // 같은 탭에서 다시 열면 세지 않는다
  const tab2 = await guest.newPage()
  await Promise.all([sent(tab2), tab2.goto(pathOf(r.slug))])
  expect(await views()).toBe(2)
  await guest.close()

  // 평가한 사람: 지난주 다른 가게 + 어제 이 가게 → "내 평가 영향" 열림. 본인이 연 것은 안 센다.
  // 평가한 다음 날부터 센다 (평가한 날의 횟수에는 평가 전에 본인이 연 것이 섞일 수 있다)
  const user = await createUser()
  await seedReviews(user.id, [
    { restaurantId: other.id, score: 2, at: new Date(Date.now() - 8 * 86_400_000).toISOString() },
    { restaurantId: r.id, score: 1, at: new Date(Date.now() - 86_400_000).toISOString() },
  ])
  await loginAs(context, user)
  await Promise.all([sent(page), page.goto(pathOf(r.slug))])
  expect(await views()).toBe(2)

  await page.goto("/me")
  const impact = page.getByRole("region", { name: "내 평가 영향" })
  await expect(impact.getByText("최근 7일 동안 내가 평가한 가게 화면이 2번 열렸어요.")).toBeVisible()
  await expect(impact.getByRole("listitem").filter({ hasText: `조회${t}` })).toContainText("2번")
})

test("밤 판정: 비밀값 없이는 못 부르고, 조건을 채우면 평가자, 판단 조건을 못 지키면 참여자로 내린다", async ({ page, context, request }) => {
  expect((await request.get("/api/cron/daily")).status()).toBe(401)
  expect((await request.get("/api/cron/daily", { headers: { authorization: "Bearer wrong" } })).status()).toBe(401)

  const t = tag()
  // 평가자 조건: 20건, 8주, 대분류 3, 가격대 2, 점수 6칸, 한 점수 25%, 5점 5%, 짝 비교 10번 모두 일치
  const cats = ["만두", "라멘", "파스타·피자", "국밥·탕"]
  const scores = [0, 0, 0, 0, 1, 1, 1, 1, 1, 2, 2, 2, 2, 2, 3, 3, 3, 3, 4, 5]
  const ps = await Promise.all(scores.map((_, i) => place(`판정${i}${t}`, cats[i % 4], (i % 2) + 1)))
  const good = await createUser()
  const reviews = await seedReviews(
    good.id,
    ps.map((p, i) => ({ restaurantId: p.id, score: scores[i], at: weekAt(i % 8) })),
  )
  // 점수 순으로 줄 세워 k번째와 k+10번째를 짝 짓는다 (두 점수가 늘 다르다: 0-2, 1-3, 1-4, 2-5 …)
  const sorted = [...reviews].sort((x, y) => x.taste_score - y.taste_score)
  const pairs = Array.from({ length: 10 }, (_, k) => {
    const [a, b] = [sorted[k], sorted[k + 10]]
    return {
      user_id: good.id,
      review_a_id: a.id,
      review_b_id: b.id,
      score_a_snapshot: a.taste_score,
      score_b_snapshot: b.taste_score,
      winner: a.taste_score > b.taste_score ? "a" : "b",
      answered_at: weekAt(9),
    }
  })
  const { error } = await admin.from("pair_comparisons").insert(pairs)
  if (error) throw error

  // 평가자였는데 판단 조건을 못 지키는 사람 (평가 1건)
  const slipping = await createUser()
  await seedReviews(slipping.id, [{ restaurantId: ps[0].id, score: 5, at: weekAt(0) }])
  await admin.from("users").update({ tier: 3 }).eq("id", slipping.id)

  const res = await request.get("/api/cron/daily", { headers: { authorization: `Bearer ${process.env.CRON_SECRET}` } })
  expect(res.status()).toBe(200)
  expect((await nicknameOf(good.id)).tier).toBe(3)
  expect((await nicknameOf(slipping.id)).tier).toBe(2)
  const { data: h } = await admin.from("tier_history").select("user_id, from_tier, to_tier, reason").in("user_id", [good.id, slipping.id])
  expect(h).toEqual(
    expect.arrayContaining([
      { user_id: good.id, from_tier: 1, to_tier: 3, reason: "promote" },
      { user_id: slipping.id, from_tier: 3, to_tier: 2, reason: "judgment_fail" },
    ]),
  )

  // 평가자 화면: 판단 조건은 충족 여부만 (기준 숫자 없이)
  await loginAs(context, good)
  await page.goto("/me")
  const list = page.getByRole("region", { name: "평가자 조건" })
  await expect(list.getByRole("listitem").filter({ hasText: "5점을 아껴 씀" })).toHaveText(/씀\s*충족$/)
  await expect(list.getByRole("listitem").filter({ hasText: "짝 비교" })).toHaveText(/맞음\s*충족$/)
  await expect(list.getByText(/10%|60%|80%/)).toHaveCount(0)
})
