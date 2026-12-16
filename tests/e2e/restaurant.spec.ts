import { expect, test, type Locator, type Route } from "@playwright/test"
import { addReview, admin, applyScores, createRestaurant, createUser, loginAs, pathOf, reviewRow, tag, tagId } from "./helpers"

/** 평가 시트의 맛 점수 버튼 (가격 대비 0~5와 헷갈리지 않게 "맛 점수" 묶음 안에서) */
const pickScore = (sheet: Locator, n: number) => sheet.getByRole("group", { name: "맛 점수" }).getByText(String(n), { exact: true }).click()

test.describe("가게 상세 (로그인 없이)", () => {
  test("공유 링크로 들어오면 점수·분포·평가가 보이고, 평가 남기기를 누르면 로그인으로 간다 @desktop", async ({ page }) => {
    const t = tag()
    const r = await createRestaurant({ name: `손만두${t}`, address: "서울 서대문구 연희동 1", district: "서대문구", region: "연희동", category: "만두" })
    const [u1, u2] = await Promise.all([createUser(), createUser()])
    const good = await tagId("재료가 좋음")
    await addReview(u1.id, r.id, 1, [good], "피가 두껍다")
    await addReview(u2.id, r.id, 2, [good])

    // 이름 부분이 틀린 옛 주소 → 지금 주소로 이동 (숫자 id로 찾는다)
    await page.goto(`/r/${r.id}-옛이름`)
    await expect(page).toHaveURL(new RegExp(`/r/${encodeURIComponent(r.slug)}$`))
    await expect(page).toHaveTitle(new RegExp(`손만두${t}.*연희동 만두`))

    await expect(page.getByRole("heading", { level: 1, name: `손만두${t}` })).toBeVisible()
    await expect(page.getByText("유효한 평가 2개")).toBeVisible()
    const dist = page.getByRole("list", { name: "맛 점수 분포 (유효한 평가)" })
    await expect(dist.getByRole("listitem")).toHaveCount(6)
    await expect(dist).toContainText("1점 1개 (50%)")
    await expect(page.getByRole("heading", { name: "평가 2개" })).toBeVisible()
    await expect(page.getByText("피가 두껍다")).toBeVisible()
    await expect(page.getByText("재료가 좋음 2")).toBeVisible()

    await page.getByRole("link", { name: "평가 남기기" }).filter({ visible: true }).click()
    await expect(page).toHaveURL(/\/login\?next=/)
    expect(decodeURIComponent(new URL(page.url()).searchParams.get("next")!)).toBe(`/r/${r.slug}/review`)
    await expect(page.getByText("평가를 남기려면 로그인이 필요합니다")).toBeVisible()
  })

  test("없는 가게는 404", async ({ page }) => {
    const res = await page.goto("/r/999999999-없는집")
    expect(res?.status()).toBe(404)
    await expect(page.getByRole("heading", { name: "찾는 페이지가 없습니다" })).toBeVisible()
  })

  test("검색: 동네와 이름 낱말로 찾고, 결과에 점수와 적은 평가 수가 보인다", async ({ page }) => {
    const t = tag()
    const r = await createRestaurant({ name: `망원칼국수${t}`, address: "서울 마포구 망원동 9", district: "마포구", region: "망원동", category: "냉면·국수" })
    const u = await createUser()
    await addReview(u.id, r.id, 2, [await tagId("간이 정확함")])

    await page.goto(`/search?q=${encodeURIComponent(`망원동 칼국수${t}`)}`)
    const link = page.getByRole("link", { name: new RegExp(`망원칼국수${t}`) })
    await expect(link).toBeVisible()
    await expect(link).toContainText("평가 1개")
    await link.click()
    await expect(page).toHaveURL(new RegExp(encodeURIComponent(r.slug)))
  })
})

test("평가가 50개를 넘으면 '더 보기'로 이어 본다 @desktop", async ({ page }) => {
  const t = tag()
  const r = await createRestaurant({ name: `평가많은집${t}`, address: "서울 마포구 망원동 4", district: "마포구", region: "망원동", category: "만두" })
  const reason = await tagId("간이 센 편")
  const users = await Promise.all(Array.from({ length: 51 }, () => createUser()))
  for (const [i, u] of users.entries()) await addReview(u.id, r.id, 1, [reason], `한줄${t}-${i}`)

  await page.goto(pathOf(r.slug))
  await expect(page.getByRole("heading", { name: "평가 51개" })).toBeVisible()
  const comments = page.getByText(new RegExp(`^한줄${t}-`))
  await expect(comments).toHaveCount(50)
  await page.getByRole("link", { name: "1개 더 보기" }).click()
  await expect(page).toHaveURL(/reviews=2/)
  await expect(comments).toHaveCount(51)
})

test.describe("평가 남기기", () => {
  test("10분에 20곳을 넘게 저장하면 잠시 막는다. 이미 남긴 가게를 고치는 것은 막지 않는다 @desktop", async ({ page, context }) => {
    const t = tag()
    const user = await createUser()
    const reason = await tagId("간이 센 편")
    // 어제 남긴 평가 하나 (10분 창 밖) + 방금 남긴 20곳
    const first = await createRestaurant({ name: `한도첫집${t}`, address: "서울 마포구 망원동 3", district: "마포구", region: "망원동", category: "만두" })
    await addReview(user.id, first.id, 1, [reason])
    const yesterday = new Date(Date.now() - 86_400_000).toISOString()
    const { error } = await admin.from("reviews").update({ updated_at: yesterday }).eq("user_id", user.id).eq("restaurant_id", first.id)
    if (error) throw error
    for (let i = 0; i < 20; i++) {
      const r = await createRestaurant({ name: `한도평가집${t}-${i}`, address: "서울 마포구 망원동 3", district: "마포구", region: "망원동", category: "만두" })
      await addReview(user.id, r.id, 1, [reason])
    }
    const next = await createRestaurant({ name: `스물한번째집${t}`, address: "서울 마포구 망원동 3", district: "마포구", region: "망원동", category: "만두" })
    await loginAs(context, user)

    await page.goto(pathOf(next.slug, "/review"))
    const sheet = page.getByRole("dialog")
    await pickScore(sheet, 1)
    await sheet.getByRole("button", { name: "평가 저장하기" }).click()
    await expect(sheet.getByRole("alert").filter({ hasText: "10분에 평가를 20곳까지 남길 수 있어요" })).toBeVisible()

    // 창 밖에서 이미 남긴 가게의 평가 고치기는 된다 (점수만 바꿔 저장)
    await page.goto(pathOf(first.slug, "/review"))
    await pickScore(page.getByRole("dialog"), 2)
    await page.getByRole("dialog").getByRole("button", { name: "평가 고치기" }).click()
    await expect(page.getByText("평가를 고쳤어요.")).toBeVisible()
  })

  test("0점은 이유를 골라야 저장된다. 충분히 머문 평가는 유효 @desktop", async ({ page, context }) => {
    const t = tag()
    const r = await createRestaurant({ name: `국밥${t}`, address: "서울 마포구 망원동 2", district: "마포구", region: "망원동", category: "국밥·탕" })
    const user = await createUser()
    await loginAs(context, user)

    await page.goto(pathOf(r.slug, "/review"))
    const sheet = page.getByRole("dialog")
    await expect(sheet.getByRole("heading", { name: `국밥${t}` })).toBeVisible()
    const save = sheet.getByRole("button", { name: "평가 저장하기" })
    await expect(save).toBeDisabled()

    await pickScore(sheet, 0)
    await expect(sheet.getByRole("radio", { name: "0 다시 갈 일은 없다" })).toBeChecked()
    await expect(sheet.getByRole("group", { name: "0점을 준 이유 (하나 이상)" })).toBeVisible()
    await expect(save).toBeDisabled() // 이유 없이는 저장 잠금

    // 이유 영역에는 부정 이유 태그만
    const reasons = sheet.getByRole("group", { name: "0점을 준 이유 (하나 이상)" })
    await expect(reasons.getByText("재료가 좋음")).toHaveCount(0)
    await reasons.getByText("잡내가 남").click()
    await expect(save).toBeEnabled()

    await sheet.getByRole("button", { name: "더 남기기 (선택)" }).click()
    await sheet.getByLabel("한 줄 코멘트").fill("국물이 미지근했다")

    await page.waitForTimeout(3200) // 체류 시간 3초 (MIN_DWELL_MS)
    await save.click()
    await expect(page.getByText("평가를 저장했어요.")).toBeVisible()
    await expect(sheet).toBeHidden()
    await expect(page).toHaveURL(new RegExp(`${encodeURIComponent(r.slug)}$`))
    await expect(page.getByText("국물이 미지근했다")).toBeVisible()
    // 점수는 매주 목요일 새벽 2시에 한꺼번에 들어간다. 그 계산이 돌면 유효한 평가로 잡힌다
    await expect(page.getByText("아직 평가 없음")).toBeVisible()
    await expect(page.getByText("유효한 평가를 모아 매주 목요일 새벽 2시에 점수를 매깁니다.")).toBeVisible()
    await applyScores(r.id)
    await page.reload()
    await expect(page.getByText("유효한 평가 1개")).toBeVisible()

    const row = await reviewRow(user.id, r.id)
    expect(row).toMatchObject({ taste_score: 0, is_valid: true, comment: "국물이 미지근했다" })
    expect(row.dwell_ms).toBeGreaterThanOrEqual(3000)

    // 다시 열면 내 평가를 고친다 (한 사람 한 가게 한 건)
    await page.getByRole("button", { name: "내 평가 고치기" }).filter({ visible: true }).click()
    await expect(page.getByRole("dialog").getByRole("group", { name: "맛 점수" }).getByRole("radio", { name: "0" })).toBeChecked()
  })

  test("너무 빨리 저장한 평가는 저장되지만 조용히 무효가 된다", async ({ page, context }) => {
    const t = tag()
    const r = await createRestaurant({ name: `빠른집${t}`, address: "서울 마포구 망원동 3", district: "마포구", region: "망원동", category: "만두" })
    const user = await createUser()
    await loginAs(context, user)

    await page.goto(pathOf(r.slug, "/review"))
    const sheet = page.getByRole("dialog")
    await pickScore(sheet, 2)
    await sheet.getByText("만두피가 얇음").click()
    await sheet.getByRole("button", { name: "평가 저장하기" }).click()

    // 사용자에게는 똑같이 저장됐다고만 보인다 (경고 없음)
    await expect(page.getByText("평가를 저장했어요.")).toBeVisible()
    await expect(page.getByText(/너무 빠|무효/)).toHaveCount(0)
    await expect(page.getByRole("heading", { name: "평가 1개" })).toBeVisible()
    await expect(page.getByText("아직 평가 없음")).toBeVisible() // 점수에는 안 들어간다

    const row = await reviewRow(user.id, r.id)
    expect(row.is_valid).toBe(false)
    expect(row.dwell_ms).toBeLessThan(3000)
  })

  test("저장하다 연결이 끊겨도 시트와 고른 점수는 그대로 남고, 다시 저장할 수 있다 @desktop", async ({ page, context }) => {
    const t = tag()
    const r = await createRestaurant({ name: `끊김집${t}`, address: "서울 마포구 망원동 7", district: "마포구", region: "망원동", category: "만두" })
    await loginAs(context, await createUser())
    await page.goto(pathOf(r.slug, "/review"))
    const sheet = page.getByRole("dialog")
    await pickScore(sheet, 2)
    // 저장 요청만 끊는다 (setOffline은 개발 서버의 새로고침 연결까지 끊어 화면을 다시 불러온다)
    const drop = (route: Route) => (route.request().method() === "POST" ? route.abort("internetdisconnected") : route.continue())
    await page.route("**/*", drop)
    await sheet.getByRole("button", { name: "평가 저장하기" }).click()
    await expect(sheet.getByRole("alert").filter({ hasText: "저장됐는지 확인하지 못했어요" })).toBeVisible()
    await expect(sheet.getByRole("radio", { name: /^2 / })).toBeChecked()
    await page.unroute("**/*", drop)
    await sheet.getByRole("button", { name: "평가 저장하기" }).click()
    await expect(page.getByText("평가를 저장했어요.")).toBeVisible()
  })

  test("태그는 5개까지만 고를 수 있다", async ({ page, context }) => {
    const t = tag()
    const r = await createRestaurant({ name: `태그집${t}`, address: "서울 마포구 망원동 4", district: "마포구", region: "망원동", category: "만두" })
    await loginAs(context, await createUser())
    await page.goto(pathOf(r.slug, "/review"))
    const sheet = page.getByRole("dialog")
    await pickScore(sheet, 2)
    const chips = sheet.getByRole("group", { name: /맛 태그/ }).getByRole("checkbox")
    for (let i = 0; i < 5; i += 1) await chips.nth(i).check({ force: true })
    await expect(sheet.getByText("5개 고름")).toBeVisible()
    await expect(chips.nth(5)).toBeDisabled()
  })
})

test.describe("내 평가", () => {
  test("내가 남긴 평가와 내 점수 분포가 보인다", async ({ page, context }) => {
    const t = tag()
    const user = await createUser()
    const a = await createRestaurant({ name: `가집${t}`, address: "서울 마포구 망원동 5", district: "마포구", region: "망원동", category: "만두" })
    const b = await createRestaurant({ name: `나집${t}`, address: "서울 마포구 망원동 6", district: "마포구", region: "망원동", category: "만두" })
    await addReview(user.id, a.id, 1, [await tagId("간이 센 편")])
    await addReview(user.id, b.id, 1, [])
    await loginAs(context, user)

    await page.goto("/me")
    await expect(page.getByRole("heading", { name: "내 평가" })).toBeVisible()
    await expect(page.getByText(/^평가자-[0-9a-f]{6}$/)).toBeVisible()
    await expect(page.getByRole("list", { name: "내 점수 분포" })).toContainText("1점 2개 (100%)")
    await expect(page.getByRole("link", { name: `가집${t}` })).toBeVisible()

    await page.getByRole("button", { name: "로그아웃" }).click()
    await expect(page).toHaveURL("/")
    await page.goto("/me")
    await expect(page).toHaveURL(/\/login\?next=%2Fme/)
  })
})

test("로그인 안 하면 등록·내 평가·운영자 화면은 로그인으로 보낸다", async ({ page }) => {
  for (const path of ["/add", "/me", "/admin"]) {
    await page.goto(path)
    await expect(page).toHaveURL(new RegExp(`/login\\?next=${encodeURIComponent(path)}`))
  }
})

test("로그인 뒤 다른 사이트로 보내는 next 값은 무시하고 홈으로 간다", async ({ page, context }) => {
  await loginAs(context, await createUser())
  await page.goto("/login?next=//evil.example")
  await expect(page).toHaveURL("http://localhost:3000/")
})

test("평가가 없는 가게는 첫 평가를 기다리는 목록에 나온다", async ({ page }) => {
  const t = tag()
  await createRestaurant({ name: `새가게${t}`, address: "서울 마포구 망원동 7", district: "마포구", region: "망원동", category: "만두" })
  await page.goto("/")
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible()
  await expect(page.getByRole("region", { name: "첫 평가를 기다리는 가게" }).getByText(`새가게${t}`)).toBeVisible()
})

test("주요 화면에 콘솔 에러(하이드레이션 불일치 포함)가 없다 @desktop", async ({ page, context }) => {
  const errors: string[] = []
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()))
  page.on("pageerror", (e) => errors.push(e.message))
  const t = tag()
  const r = await createRestaurant({ name: `에러없는집${t}`, address: "서울 마포구 망원동 8", district: "마포구", region: "망원동", category: "만두" })
  await loginAs(context, await createUser())
  for (const path of ["/", `/search?q=${encodeURIComponent(`에러없는집${t}`)}`, pathOf(r.slug), pathOf(r.slug, "/review"), "/add", "/me"]) {
    await page.goto(path)
    await page.waitForLoadState("networkidle")
  }
  expect(errors).toEqual([])
})
