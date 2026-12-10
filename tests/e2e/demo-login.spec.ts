import { expect, test } from "@playwright/test"
import { createRestaurant, pathOf, tag } from "./helpers"

// 데모 사이트 전용 체험 로그인 (DEMO_LOGIN=1 + Supabase 익명 로그인). e2e 서버는 둘 다 켜져 있다.

test("체험 계정으로 로그인하면 보던 곳으로 돌아가고, 평가를 남길 수 있다 @desktop", async ({ page }) => {
  const t = tag()
  const r = await createRestaurant({ name: `체험만두${t}`, address: "서울 마포구 망원동 9", district: "마포구", region: "망원동", category: "만두" })

  await page.goto(pathOf(r.slug, "/review"))
  await expect(page).toHaveURL(/\/login\?next=/)
  await page.getByRole("button", { name: "체험 계정으로 로그인" }).click()

  const sheet = page.getByRole("dialog")
  await expect(sheet.getByRole("heading", { name: `체험만두${t}` })).toBeVisible()
  await sheet.getByRole("group", { name: "맛 점수" }).getByText("2", { exact: true }).click()
  await sheet.getByRole("button", { name: "평가 저장하기" }).click()
  await expect(page.getByText("평가를 저장했어요.")).toBeVisible()

  // 체험 계정도 닉네임만 보인다
  await page.goto("/me")
  await expect(page.getByText(/^평가자-[0-9a-f]{6}$/)).toBeVisible()
  await expect(page.getByRole("link", { name: `체험만두${t}` })).toBeVisible()
})
