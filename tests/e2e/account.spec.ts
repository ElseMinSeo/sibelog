import { expect, test } from "@playwright/test"
import { addReview, admin, applyScores, createRestaurant, createUser, loginAs, reviewRow, tag, tagId } from "./helpers"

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

  test("내 평가 하나만 지울 수 있고, 다른 평가와 가게 점수는 주간 계산까지 그대로다", async ({ page, context }) => {
    const t = tag()
    const me = await createUser()
    const other = await createUser()
    const place = (name: string) => createRestaurant({ name: `${name}${t}`, address: "서울 마포구 망원동 8", district: "마포구", region: "망원동", category: "만두" })
    const [wrong, keep] = [await place("지울집"), await place("남길집")]
    const good = await tagId("재료가 좋음")
    await addReview(me.id, wrong.id, 1, [good], "잘못 남긴 평가")
    await addReview(me.id, keep.id, 2, [good])
    await addReview(other.id, wrong.id, 3, [good])

    await loginAs(context, me)
    await page.goto("/me")
    await page.getByRole("button", { name: `지울집${t} 평가 지우기` }).click()
    const dialog = page.getByRole("dialog", { name: "이 평가를 지울까요?" })
    await expect(dialog).toContainText(`지울집${t} · 1점`)
    await dialog.getByRole("button", { name: "그만두기" }).click()
    await expect(page.getByText("잘못 남긴 평가")).toBeVisible()

    await page.getByRole("button", { name: `지울집${t} 평가 지우기` }).click()
    await dialog.getByRole("button", { name: "평가 지우기" }).click()
    await expect(page.getByText("평가를 지웠어요.")).toBeVisible()
    await expect(page.getByText("잘못 남긴 평가")).toHaveCount(0)
    await expect(page.getByRole("link", { name: `남길집${t}` })).toBeVisible()

    const left = await admin.from("reviews").select("user_id, restaurant_id").in("restaurant_id", [wrong.id, keep.id]).order("restaurant_id")
    expect(left.data).toEqual([
      { user_id: other.id, restaurant_id: wrong.id },
      { user_id: me.id, restaurant_id: keep.id },
    ])
    expect((await admin.from("users").select("valid_review_count").eq("id", me.id).single()).data?.valid_review_count).toBe(1)
    const count = async () => (await admin.from("restaurant_scores").select("review_count").eq("restaurant_id", wrong.id).single()).data?.review_count
    expect(await count()).toBe(2)
    await applyScores(wrong.id)
    expect(await count()).toBe(1)
  })

  test("남의 평가, 운영자가 내린 평가, 방금 영수증을 올린 평가는 지울 수 없다", async ({ page, context }) => {
    const t = tag()
    const me = await createUser()
    const other = await createUser()
    const place = (name: string) => createRestaurant({ name: `${name}${t}`, address: "서울 마포구 망원동 8", district: "마포구", region: "망원동", category: "만두" })
    const [mine, hidden, receipt] = [await place("내집"), await place("내린집"), await place("영수증집")]
    const good = await tagId("재료가 좋음")
    for (const r of [mine, hidden, receipt]) await addReview(me.id, r.id, 1, [good])
    await addReview(other.id, mine.id, 3, [good])
    await admin.from("reviews").update({ is_hidden: true }).eq("user_id", me.id).eq("restaurant_id", hidden.id)
    const { id: receiptReview } = await reviewRow(me.id, receipt.id)
    await admin.from("receipts").insert({ review_id: receiptReview, user_id: me.id, image_sha256: `${t}`.padEnd(64, "0"), image_path: null })

    await loginAs(context, me)
    await page.goto("/me")
    await expect(page.getByRole("button", { name: `내린집${t} 평가 지우기` })).toHaveCount(0)

    await page.getByRole("button", { name: `영수증집${t} 평가 지우기` }).click()
    const dialog = page.getByRole("dialog", { name: "이 평가를 지울까요?" })
    await dialog.getByRole("button", { name: "평가 지우기" }).click()
    await expect(dialog.getByRole("alert")).toContainText("영수증을 올린 지 한 시간이 지나야 지울 수 있어요.")
    await dialog.getByRole("button", { name: "그만두기" }).click()

    // 폼의 숨은 번호를 남의 평가·내린 평가로 바꿔 보낸다
    for (const [userId, place] of [[other.id, mine], [me.id, hidden]] as const) {
      const { id } = await reviewRow(userId, place.id)
      await page.goto("/me")
      await page.getByRole("button", { name: `내집${t} 평가 지우기` }).click()
      await dialog.locator('input[name="reviewId"]').evaluate((el, v) => ((el as HTMLInputElement).value = String(v)), id)
      const done = page.waitForResponse((r) => r.request().method() === "POST" && r.url().endsWith("/me"))
      await dialog.getByRole("button", { name: "평가 지우기" }).click()
      await done
      expect((await reviewRow(userId, place.id)).id).toBe(id)
    }
    expect((await admin.from("reviews").select("id").eq("user_id", me.id)).data).toHaveLength(3)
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
