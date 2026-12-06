import { expect, test } from "@playwright/test"

// 밤·낮 테마 (사용자 요청 2026-12-06). 밤이 기본, 고른 테마는 쿠키로 기억한다.

const html = (page: import("@playwright/test").Page) => page.locator("html")
const themeColor = (page: import("@playwright/test").Page) => page.locator('meta[name="theme-color"]')

test("처음 오면 밤 테마. 바꾸면 바로 낮이 되고, 다시 와도 낮으로 그린다 @desktop", async ({ page, context }) => {
  const errors: string[] = []
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()))

  await page.goto("/")
  await expect(html(page)).toHaveClass(/\bdark\b/)
  await expect(themeColor(page)).toHaveAttribute("content", "#0E121A")

  await page.getByRole("button", { name: "낮 테마로 바꾸기" }).click()
  await expect(html(page)).not.toHaveClass(/\bdark\b/)
  await expect(themeColor(page)).toHaveAttribute("content", "#F1EDE5")
  await expect(page.getByRole("button", { name: "밤 테마로 바꾸기" })).toBeVisible()
  expect((await context.cookies()).find((c) => c.name === "theme")?.value).toBe("day")

  // 서버가 첫 HTML부터 낮으로 그린다 (불러오는 동안 밤이 번쩍 보이지 않음)
  const first = await (await page.request.get("/")).text()
  expect(first).toMatch(/<html lang="ko" class="h-full antialiased">/)
  expect(first).toContain('<meta name="theme-color" content="#F1EDE5"/>')

  // 다른 페이지로 가도, 새로 열어도 낮
  await page.goto("/search?q=%EB%A7%9D%EC%9B%90")
  await expect(html(page)).not.toHaveClass(/\bdark\b/)
  await page.reload()
  await expect(html(page)).not.toHaveClass(/\bdark\b/)

  // 다시 밤으로
  await page.getByRole("button", { name: "밤 테마로 바꾸기" }).click()
  await expect(html(page)).toHaveClass(/\bdark\b/)
  expect((await context.cookies()).find((c) => c.name === "theme")?.value).toBe("night")
  expect(errors).toEqual([])
})

test("이상한 쿠키 값이면 밤으로 그린다", async ({ page, context }) => {
  await context.addCookies([{ name: "theme", value: "<script>", url: "http://localhost:3000" }])
  await page.goto("/")
  await expect(html(page)).toHaveClass(/\bdark\b/)
  await expect(page.getByRole("button", { name: "낮 테마로 바꾸기" })).toBeVisible()
})
