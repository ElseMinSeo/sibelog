import { expect, test } from "@playwright/test"
import { addReview, admin, createRestaurant, createUser, loginAs, pathOf, tag, tagId } from "./helpers"

// 언어 고르기 (사용자 요청 2026-12-27): 한국어·영어·일본어·중국어·프랑스어. 가게·동네 이름은 한국어가 아니면 모두 영어로.

const setLanguage = (context: import("@playwright/test").BrowserContext, value: string) =>
  context.addCookies([{ name: "lang", value, url: "http://localhost:3000" }])

const place = (name: string, category = "만두", region = "망원동") =>
  createRestaurant({ name, address: `서울 마포구 ${region} 9`, district: "마포구", region, category })

test("지구본에서 고르면 바로 바뀌고, 다시 와도 그 언어다. 한국어로 되돌릴 수 있다 @desktop", async ({ page, context }) => {
  const errors: string[] = []
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()))
  await page.goto("/")
  await expect(page.locator("html")).toHaveAttribute("lang", "ko")
  await expect(page.getByRole("heading", { name: "동네로 찾기" })).toBeVisible()

  const steps = [
    ["언어 (Language)", "en", "en", "Browse by area"],
    ["Language", "ja", "ja", "エリアから探す"],
    ["言語 (Language)", "zh", "zh-CN", "按地区找"],
    ["语言 (Language)", "fr", "fr", "Par quartier"],
  ] as const
  for (const [label, value, lang, heading] of steps) {
    await page.getByLabel(label, { exact: true }).selectOption(value)
    await expect(page.locator("html")).toHaveAttribute("lang", lang)
    await expect(page.getByRole("heading", { name: heading })).toBeVisible()
    // 폰에서 옆으로 넘치지 않는다
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0)
  }

  await page.reload()
  await expect(page.locator("html")).toHaveAttribute("lang", "fr")
  expect((await context.cookies()).find((c) => c.name === "lang")?.value).toBe("fr")
  await page.getByLabel("Langue (Language)", { exact: true }).selectOption("ko")
  await expect(page.getByRole("heading", { name: "동네로 찾기" })).toBeVisible()
  expect(errors).toEqual([])
})

test("영어 화면: 가게 이름이 영어로 보이고, 영어 이름·동네·분류로 찾아진다. 한국어 화면은 그대로다", async ({ page, context }) => {
  const word = "또바기" // 다른 시험 자료와 겹치지 않는 낱말
  const shop = await place(`${word}만두 마포직영점`)
  await place(`${word}국밥`, "국밥·탕", "합정동")
  await setLanguage(context, "en")

  const finds = async (q: string, n: number) => {
    await page.goto(`/search?q=${encodeURIComponent(q)}`)
    await expect(page.getByRole("main").getByRole("listitem").filter({ hasText: "Ttobagi" })).toHaveCount(n)
  }
  await finds("ttobagi", 2)
  await finds("Ttobagi Mandu Mapo Branch", 1) // 보이는 이름을 통째로
  await finds("Ttobagi Hapjeong-dong", 1)
  await finds("Ttobagi dumplings", 1) // 분류
  await finds(word, 2) // 한국어로 쳐도

  await page.goto(pathOf(shop.slug))
  await expect(page.getByRole("heading", { level: 1, name: "Ttobagi Mandu Mapo Branch" })).toBeVisible()
  await expect(page).toHaveTitle(/^Ttobagi Mandu Mapo Branch \(Mangwon-dong, Dumplings\) \| Sibelog$/)
  await expect(page.getByText("서울 마포구 망원동 9")).toBeVisible() // 주소는 한국어 (길 찾기·택시에 그대로 쓴다)

  await setLanguage(context, "ko")
  await page.goto(pathOf(shop.slug))
  await expect(page.getByRole("heading", { level: 1, name: `${word}만두 마포직영점` })).toBeVisible()
  await page.goto("/search?q=ttobagi")
  await expect(page.getByRole("heading", { name: "‘ttobagi’에 맞는 가게가 없습니다" })).toBeVisible()
})

test("서버가 돌려주는 말도 고른 언어다: 가게 등록 오류, 평가 지우기", async ({ page, context }) => {
  const user = await createUser()
  const shop = await place(`지울만두${tag()}`)
  await addReview(user.id, shop.id, 2, [await tagId("간이 정확함")])
  await loginAs(context, user)

  await setLanguage(context, "ja")
  await page.goto("/add")
  await page.getByRole("main").getByRole("button", { name: "お店を登録する" }).click()
  await expect(page.getByText("お店の名前を書いてください。")).toBeVisible()

  await setLanguage(context, "en")
  await page.goto("/me")
  await page.getByRole("button", { name: /^Delete review of Jiul Mandu/ }).click()
  await page.getByRole("dialog").getByRole("button", { name: "Delete review" }).click()
  await expect(page.getByText("Review deleted.")).toBeVisible()
  await expect(page.getByRole("heading", { name: "You haven’t left any reviews yet" })).toBeVisible()
  const { count } = await admin.from("reviews").select("id", { count: "exact", head: true }).eq("user_id", user.id)
  expect(count).toBe(0)
})
