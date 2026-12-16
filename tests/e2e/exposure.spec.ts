import { expect, test } from "@playwright/test"
import { addReview, admin, createRestaurant, createUser, loginAs, makeAdmin, tag, tagId } from "./helpers"

// 밤·낮 테마별 분류 노출 (사용자 요청 2026-12-16): 홈 "종류로 찾기" 순서와 추천 목록의 분류 몫이 테마를 따른다.

const firstTile = (page: import("@playwright/test").Page) =>
  page.getByRole("region", { name: "종류로 찾기" }).getByRole("listitem").first()

test("밤에는 주점·바, 낮에는 카페·디저트가 앞에 서고, 테마를 바꾸면 새로고침 없이 바뀐다", async ({ page }) => {
  const errors: string[] = []
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()))

  await page.goto("/")
  await expect(firstTile(page)).toContainText("주점·바")
  await expect(page.getByText("밤에는 주점·바를 더 많이 보여 줍니다")).toBeVisible()

  await page.getByRole("button", { name: "낮 테마로 바꾸기" }).click()
  await expect(firstTile(page)).toContainText("카페·디저트")
  await expect(page.getByText("낮에는 카페·디저트를 더 많이 보여 줍니다")).toBeVisible()
  expect(errors).toEqual([])
})

test("운영자가 낮에 주점·바를 빼면 낮 추천에서만 빠진다 @desktop", async ({ page, context }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "공용 설정을 바꾸므로 한 번만")
  const t = tag()
  const bar = await createRestaurant({ name: `밤집${t}`, address: "서울 마포구 망원동 21", district: "마포구", region: "망원동", category: "호프·포차" })
  const rater = await createUser()
  await addReview(rater.id, bar.id, 4, [await tagId("간이 정확함")])

  const boss = await createUser()
  await makeAdmin(boss.id)
  await loginAs(context, boss)
  try {
    await page.goto("/admin")
    const form = page.getByRole("region", { name: "밤·낮 추천 비중" })
    await form.getByLabel("주점·바 낮").selectOption({ label: "빼기" })
    await form.getByRole("button", { name: "비중 저장하기" }).click()
    await expect(form.getByRole("row", { name: /주점·바/ })).toContainText("약 0곳")
    await page.reload()
    await expect(page.getByRole("region", { name: "밤·낮 추천 비중" }).getByLabel("주점·바 낮")).toHaveValue("0")

    const top = page.getByRole("region", { name: "점수 높은 가게" })
    await page.goto("/")
    await expect(top).toContainText(`밤집${t}`)
    await page.getByRole("button", { name: "낮 테마로 바꾸기" }).click()
    await expect(top).not.toContainText(`밤집${t}`)
    await expect(firstTile(page)).toContainText("카페·디저트")
    // 빼기여도 "종류로 찾기"에는 남는다 (맨 뒤)
    await expect(page.getByRole("region", { name: "종류로 찾기" }).getByRole("listitem").last()).toContainText("주점·바")
  } finally {
    await admin.from("categories").update({ day_exposure: 1 }).is("parent_id", null).eq("name", "주점·바")
  }
})
