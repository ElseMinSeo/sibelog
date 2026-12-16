import { expect, test } from "@playwright/test"
import { addReview, admin, applyScores, createRestaurant, createUser, loginAs, tag, tagId } from "./helpers"

test.describe("계정", () => {
  test("닉네임을 바꾸고, 규칙에 어긋나거나 30일 안에 또 바꾸면 이유를 알려 준다", async ({ page, context }) => {
    const t = tag()
    const user = await createUser()
    await loginAs(context, user)
    await page.goto("/me")

    await page.getByRole("button", { name: "닉네임 바꾸기" }).click()
    const dialog = page.getByRole("dialog", { name: "닉네임 바꾸기" })
    await dialog.getByLabel("새 닉네임").fill("운영자")
    await dialog.getByRole("button", { name: "바꾸기" }).click()
    await expect(dialog.getByRole("alert")).toHaveText("운영자로 보일 수 있는 이름은 쓸 수 없어요.")
    await expect(dialog.getByLabel("새 닉네임")).toHaveValue("운영자")

    await dialog.getByLabel("새 닉네임").fill(`만두${t}`)
    await dialog.getByRole("button", { name: "바꾸기" }).click()
    await expect(page.getByText("닉네임을 바꿨어요.")).toBeVisible()
    await expect(dialog).toBeHidden()
    await expect(page.getByText(`만두${t}`, { exact: true })).toBeVisible()

    await page.getByRole("button", { name: "닉네임 바꾸기" }).click()
    await expect(dialog.getByLabel("새 닉네임")).toHaveValue(`만두${t}`)
    await dialog.getByLabel("새 닉네임").fill(`국밥${t}`)
    await dialog.getByRole("button", { name: "바꾸기" }).click()
    await expect(dialog.getByRole("alert")).toContainText("닉네임은 30일에 한 번 바꿀 수 있어요.")
  })

  test("계정을 지우면 평가가 함께 지워지고, 가게 점수는 주간 계산 때 평가를 빼고 다시 매긴다", async ({ page, context }) => {
    const t = tag()
    const leaver = await createUser()
    const stayer = await createUser()
    const r = await createRestaurant({ name: `떠난집${t}`, address: "서울 마포구 망원동 7", district: "마포구", region: "망원동", category: "만두" })
    const good = await tagId("재료가 좋음")
    await addReview(leaver.id, r.id, 4, [good])
    await addReview(stayer.id, r.id, 1, [good])
    const count = async () =>
      (await admin.from("restaurant_scores").select("review_count").eq("restaurant_id", r.id).single()).data?.review_count
    expect(await count()).toBe(2)

    await loginAs(context, leaver)
    await page.goto("/me")
    await page.getByRole("button", { name: "계정 지우기" }).click()
    const dialog = page.getByRole("dialog", { name: "계정을 지울까요?" })
    await expect(dialog).toContainText("남긴 평가 1개가 함께 지워지고")
    await dialog.getByRole("button", { name: "계정 지우기" }).click()

    await expect(page.getByText("계정을 지웠어요.", { exact: false })).toBeVisible()
    await expect(page).toHaveURL("/")
    expect(await count()).toBe(2) // 주간 계산 전에는 그대로
    await applyScores(r.id)
    expect(await count()).toBe(1)
    const { data } = await admin.auth.admin.getUserById(leaver.id)
    expect(data.user).toBeNull()
    expect((await admin.from("reviews").select("id").eq("user_id", leaver.id)).data).toEqual([])

    await page.goto("/me")
    await expect(page).toHaveURL(/\/login\?next=%2Fme/)
  })
})
