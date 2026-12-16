import { expect, test } from "@playwright/test"
import { admin, categoryId, createRestaurant, E2E_MARK, pathOf, tag } from "./helpers"

// 앱 껍데기와 홈 포털 (2026-12-11 리디자인): 동네·종류별 가게 수, 아래 탭 막대, 뒤로·공유, 빈 결과 동네 추천, PWA

test("홈: 동네별 가게 수가 DB에서 나오고, 누르면 그 동네로 검색한다", async ({ page, isMobile }) => {
  const t = tag()
  const region = `시험동${t}`
  await createRestaurant({ name: `동네국밥${t}`, address: `서울특별시 마포구 시험로 1 (${region})`, district: "마포구", region, category: "만두" })

  await page.goto("/")
  await expect(page.getByRole("heading", { name: "동네로 찾기" })).toBeVisible()
  await expect(page.getByRole("heading", { name: "종류로 찾기" })).toBeVisible()
  // 동네가 많으면 새 동네(가게 1곳)는 큰 타일이 아니라 아래 목록에 있고, 폰은 그 목록이 접혀 있다.
  // 로컬 DB에 동네가 몇 개 없으면(db reset 직후) 큰 타일에 바로 보인다.
  const more = page.getByRole("button", { name: /다른 동네 \d+곳 보기/ })
  if (isMobile && (await more.count())) await more.click()
  // 목록은 "동네 1", 큰 타일은 "동네 가게 1곳"
  const link = page.getByRole("link", { name: new RegExp(`^${region}\\s*(가게\\s*)?1곳?$`) })
  await expect(link).toBeVisible()
  await link.click()
  await expect(page).toHaveURL(/\/search\?q=/)
  await expect(page.getByRole("searchbox")).toHaveValue(`마포구 ${region}`)
  await expect(page.getByRole("link", { name: new RegExp(`동네국밥${t}`) })).toBeVisible()
})

test("검색 결과가 50곳을 넘으면 '더 보기'로 이어 본다", async ({ page }) => {
  const t = tag()
  const cat = await categoryId("만두")
  const rows = Array.from({ length: 51 }, (_, i) => ({
    name: `더보기집${t}-${String(i).padStart(2, "0")}`,
    address: `서울 마포구 망원동 ${i} ${E2E_MARK}`,
    district: "마포구",
    region: "망원동",
    category_id: cat,
    price_band: 2,
  }))
  const { error } = await admin.from("restaurants").insert(rows)
  if (error) throw error

  await page.goto(`/search?q=${encodeURIComponent(`더보기집${t}`)}`)
  await expect(page.getByRole("heading", { name: /검색 결과 51곳/ })).toBeVisible()
  const items = page.getByRole("link", { name: new RegExp(`더보기집${t}`) })
  await expect(items).toHaveCount(50)
  await page.getByRole("link", { name: "1곳 더 보기" }).click()
  await expect(page).toHaveURL(/page=2/)
  await expect(items).toHaveCount(51)
  await expect(page.getByRole("link", { name: /더 보기$/ })).toHaveCount(0)
})

test("검색 결과가 없으면 동네를 골라 다시 찾게 한다", async ({ page }) => {
  await page.goto(`/search?q=${encodeURIComponent(`없는가게${tag()}`)}`)
  await expect(page.getByRole("heading", { name: /에 맞는 가게가 없습니다$/ })).toBeVisible()
  await expect(page.getByRole("heading", { name: "동네로 찾기" })).toBeVisible()
  const first = page.getByRole("region", { name: "동네로 찾기" }).getByRole("link").first()
  await expect(first).toHaveAttribute("href", /^\/search\?q=/)
})

test("폰: 아래 탭 막대가 있고, 평가를 남길 수 있는 가게 화면에서는 평가 남기기 막대가 대신한다", async ({ page, isMobile }) => {
  test.skip(!isMobile, "탭 막대는 폰 화면에만 있다")
  const t = tag()
  const r = await createRestaurant({ name: `탭막대집${t}`, address: "서울 마포구 망원동 7", district: "마포구", region: "망원동", category: "만두" })

  await page.goto("/")
  const tabs = page.getByRole("navigation", { name: "탭 메뉴" })
  await expect(tabs).toBeVisible()
  await expect(tabs.getByRole("link", { name: "홈" })).toHaveAttribute("aria-current", "page")
  await tabs.getByRole("link", { name: "검색" }).click()
  await expect(page).toHaveURL(/\/search$/)
  await expect(tabs.getByRole("link", { name: "검색" })).toHaveAttribute("aria-current", "page")

  await page.goto(pathOf(r.slug))
  await expect(page.getByRole("link", { name: "평가 남기기" }).filter({ visible: true })).toBeVisible()
  await expect(tabs).toBeHidden()
})

test("폰: 아래로 스크롤하면 머리말이 숨고, 위로 올리면 다시 나온다", async ({ page, isMobile }) => {
  test.skip(!isMobile, "데스크톱 머리말은 숨지 않는다")
  await page.goto("/")
  const header = page.locator("header")
  // 스크롤 감지는 화면이 살아난(하이드레이션) 뒤에 붙으므로, 숨을 때까지 조금씩 내린다
  await expect
    .poll(async () => {
      await page.evaluate(() => window.scrollBy(0, 150))
      return header.getAttribute("data-hidden")
    })
    .toBe("true")
  await page.evaluate(() => window.scrollBy(0, -200))
  await expect(header).toHaveAttribute("data-hidden", "false")
})

test("가게 화면 뒤로: 링크로 바로 들어왔으면 홈으로, 사이트 안에서 왔으면 온 곳으로", async ({ page }) => {
  const t = tag()
  const r = await createRestaurant({ name: `뒤로집${t}`, address: "서울 마포구 합정동 3", district: "마포구", region: "합정동", category: "만두" })

  await page.goto(pathOf(r.slug))
  await page.getByRole("button", { name: "뒤로" }).click()
  await expect(page).toHaveURL(/\/$/)

  await page.goto(`/search?q=${encodeURIComponent(`뒤로집${t}`)}`)
  await page.getByRole("link", { name: new RegExp(`뒤로집${t}`) }).click()
  await expect(page.getByRole("heading", { name: `뒤로집${t}` })).toBeVisible()
  await page.getByRole("button", { name: "뒤로" }).click()
  await expect(page).toHaveURL(/\/search\?q=/)
})

test("가게 화면 공유: 공유 창이 없는 브라우저에서는 링크를 복사한다 @desktop", async ({ page, context, isMobile }) => {
  test.skip(isMobile, "클립보드 권한은 데스크톱 크롬에서만 시험한다")
  await context.grantPermissions(["clipboard-read", "clipboard-write"])
  await page.addInitScript(() => Object.defineProperty(navigator, "share", { value: undefined }))
  const t = tag()
  const r = await createRestaurant({ name: `공유집${t}`, address: "서울 마포구 연남동 4", district: "마포구", region: "연남동", category: "만두" })

  await page.goto(pathOf(r.slug))
  await page.getByRole("button", { name: "공유" }).click()
  await expect(page.getByText("가게 링크를 복사했습니다")).toBeVisible()
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(new URL(pathOf(r.slug), page.url()).toString())
})

test("홈 화면에 추가: manifest와 아이콘이 있다", async ({ request }) => {
  const res = await request.get("/manifest.webmanifest")
  expect(res.ok()).toBe(true)
  const m = await res.json()
  expect(m.name).toBe("시베로그")
  expect(m.display).toBe("standalone")
  for (const icon of m.icons) expect((await request.get(icon.src)).ok()).toBe(true)
  expect((await request.get("/apple-icon.png")).ok()).toBe(true)
  expect((await request.get("/icon.svg")).ok()).toBe(true)
})
