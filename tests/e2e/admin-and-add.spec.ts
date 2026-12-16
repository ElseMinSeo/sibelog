import { expect, test } from "@playwright/test"
import { addReview, admin, createRestaurant, createUser, E2E_MARK, loginAs, makeAdmin, pathOf, tag, tagId } from "./helpers"

test.describe("가게 등록", () => {
  test("비슷한 이름이 같은 구에 있으면 경고하고, 그래도 등록할 수 있다", async ({ page, context }) => {
    const t = tag()
    const existing = await createRestaurant({ name: `할매국밥${t}`, address: "서울 강서구 화곡동 1", district: "강서구", region: "화곡동", category: "국밥·탕" })
    await loginAs(context, await createUser())

    await page.goto("/add")
    await page.getByText("아니요", { exact: true }).click()
    await page.getByLabel("가게 이름").fill(`할매 국밥${t} (본점)`)
    await page.getByLabel("주소").fill(`서울 강서구 화곡로 12 (화곡동) ${E2E_MARK}`)
    await page.getByLabel("음식 분류").selectOption({ label: "국밥·탕" })
    await page.getByText("1만원대").click()
    await page.getByRole("button", { name: "가게 등록하기" }).click()

    const warning = page.getByRole("alert").filter({ hasText: "비슷한 이름의 가게가 있습니다" })
    await expect(warning).toBeVisible()
    await expect(warning.getByRole("link", { name: new RegExp(`할매국밥${t}`) })).toHaveAttribute("href", pathOf(existing.slug))
    // 입력한 값은 남아 있다
    await expect(page.getByLabel("가게 이름")).toHaveValue(`할매 국밥${t} (본점)`)

    await warning.getByRole("button", { name: "다른 가게예요. 그래도 등록하기" }).click()
    await expect(page).toHaveURL(new RegExp(`/r/\\d+-${encodeURIComponent("화곡동")}-`))
    await expect(page.getByRole("heading", { level: 1, name: `할매 국밥${t} (본점)` })).toBeVisible()
    await expect(page.getByText("아직 평가 없음")).toBeVisible()
  })

  test("프랜차이즈면 브랜드와 지점을 따로 받아 '브랜드 지점'으로 등록한다", async ({ page, context }) => {
    const t = tag()
    await loginAs(context, await createUser())
    await page.goto("/add")
    // 프랜차이즈 여부를 고르지 않으면 그것부터 묻는다
    await page.getByRole("button", { name: "가게 등록하기" }).click()
    await expect(page.getByText("프랜차이즈 가게인지 골라 주세요.")).toBeVisible()
    await expect(page.getByRole("radio", { name: "아니요" })).toBeFocused()

    await page.getByText("예, 지점이에요").click()
    await page.getByLabel("브랜드 이름").fill(`체인치킨${t}`)
    await page.getByLabel("주소").fill(`서울 마포구 망원동 20 ${E2E_MARK}`)
    await page.getByLabel("음식 분류").selectOption({ label: "만두" })
    await page.getByText("1만원대").click()
    await page.getByRole("button", { name: "가게 등록하기" }).click()
    // 지점 이름이 비었으면 그 칸으로 커서가 가고, 적은 값은 남아 있다
    const branch = page.getByLabel("지점 이름")
    await expect(branch).toBeFocused()
    await expect(branch).toHaveAccessibleDescription(/지점 이름을 적어 주세요/)
    await expect(page.getByLabel("브랜드 이름")).toHaveValue(`체인치킨${t}`)

    await branch.fill("망원점")
    await page.getByRole("button", { name: "가게 등록하기" }).click()
    await expect(page.getByRole("heading", { level: 1, name: `체인치킨${t} 망원점` })).toBeVisible()
    await expect(page.getByText(`· 체인치킨${t} 지점`)).toBeVisible()
  })

  test("주소에 시·군·구가 없으면 고칠 방법을 알려 준다", async ({ page, context }) => {
    await loginAs(context, await createUser())
    await page.goto("/add")
    await page.getByText("아니요", { exact: true }).click()
    await page.getByLabel("가게 이름").fill(`주소없는집${tag()}`)
    await page.getByLabel("주소").fill("화곡로 12번지")
    await page.getByLabel("음식 분류").selectOption({ label: "만두" })
    await page.getByText("1만원 미만").click()
    await page.getByRole("button", { name: "가게 등록하기" }).click()
    // 틀린 칸으로 커서가 가고, 그 칸의 설명으로 고칠 방법을 읽어 준다
    const address = page.getByLabel("주소")
    await expect(address).toBeFocused()
    await expect(address).toHaveAccessibleDescription(/시·군·구까지 적어 주세요/)
    await expect(page.getByText(/시·군·구까지 적어 주세요/)).toBeVisible()
    await expect(page).toHaveURL(/\/add$/)
  })
})

test.describe("한 사람이 짧은 시간에 너무 많이 쓰면 잠시 막는다", () => {
  test("가게 등록: 한 시간에 10곳까지", async ({ page, context }) => {
    const me = await createUser()
    const t = tag()
    for (let i = 0; i < 10; i++) {
      await createRestaurant(
        { name: `한도집${t}-${i}`, address: "서울 마포구 망원동 9", district: "마포구", region: "망원동", category: "만두" },
        { created_by: me.id },
      )
    }
    await loginAs(context, me)
    await page.goto("/add")
    await page.getByText("아니요", { exact: true }).click()
    await page.getByLabel("가게 이름").fill(`열한번째집${t}`)
    await page.getByLabel("주소").fill(`서울 마포구 망원동 10 ${E2E_MARK}`)
    await page.getByLabel("음식 분류").selectOption({ label: "만두" })
    await page.getByText("1만원 미만").click()
    await page.getByRole("button", { name: "가게 등록하기" }).click()
    await expect(page.getByRole("alert").filter({ hasText: "한 시간에 가게를 10곳까지 등록할 수 있어요" })).toBeVisible()
    await expect(page).toHaveURL(/\/add$/)
  })

  test("신고·정정 요청: 한 시간에 10건까지 @desktop", async ({ page, context }) => {
    const me = await createUser()
    const t = tag()
    const r = await createRestaurant({ name: `신고한도집${t}`, address: "서울 마포구 망원동 11", district: "마포구", region: "망원동", category: "만두" })
    const rows = Array.from({ length: 10 }, (_, i) => ({ reporter_id: me.id, target_type: "restaurant", target_id: String(r.id), reason: `준비${i}` }))
    const { error } = await admin.from("reports").insert(rows)
    if (error) throw error
    await loginAs(context, me)
    await page.goto(pathOf(r.slug))
    await page.getByRole("button", { name: "가게 정보 정정 요청" }).click()
    await page.getByRole("dialog").getByRole("textbox").fill(`열한번째 ${t}`)
    await page.getByRole("button", { name: "보내기" }).click()
    await expect(page.getByRole("dialog")).toContainText("한 시간에 10건까지 보낼 수 있어요")
    await expect(page.getByRole("dialog").getByRole("textbox")).toHaveValue(`열한번째 ${t}`) // 막혀도 적은 글은 남는다
    // 닫았다 다시 열면 지난 오류 문구는 없다
    await page.keyboard.press("Escape")
    await page.getByRole("button", { name: "가게 정보 정정 요청" }).click()
    await expect(page.getByRole("dialog").getByRole("textbox")).toBeVisible()
    await expect(page.getByRole("dialog")).not.toContainText("한 시간에 10건까지")
  })
})

test.describe("운영자", () => {
  test("운영자가 아니면 운영자 화면은 없는 페이지다", async ({ page, context }) => {
    await loginAs(context, await createUser())
    const res = await page.goto("/admin")
    expect(res?.status()).toBe(404)
  })

  test("신고를 받아 평가를 숨기고, 숨겨도 점수는 그대로다 @desktop", async ({ page, context, browser }) => {
    const t = tag()
    const r = await createRestaurant({ name: `신고집${t}`, address: "서울 강서구 화곡동 2", district: "강서구", region: "화곡동", category: "만두" })
    const writer = await createUser()
    await addReview(writer.id, r.id, 1, [await tagId("간이 센 편")], `광고글${t}`)

    // 다른 사용자가 신고한다
    const reporterContext = await browser.newContext()
    await loginAs(reporterContext, await createUser())
    const reporterPage = await reporterContext.newPage()
    await reporterPage.goto(pathOf(r.slug))
    await reporterPage.getByRole("button", { name: "신고" }).click()
    await reporterPage.getByRole("dialog").getByRole("textbox").fill(`광고예요 ${t}`)
    await reporterPage.getByRole("button", { name: "보내기" }).click()
    await expect(reporterPage.getByText("보냈어요. 운영자가 확인합니다.")).toBeVisible()
    await reporterContext.close()

    const boss = await createUser()
    await makeAdmin(boss.id)
    await loginAs(context, boss)
    await page.goto("/admin")
    const report = page.getByRole("listitem").filter({ hasText: `광고예요 ${t}` })
    await expect(report).toContainText(`광고글${t}`)
    await report.getByRole("button", { name: "이 평가 숨기기" }).click()
    await expect(page.getByRole("listitem").filter({ hasText: `광고글${t}` }).first()).toContainText("숨김")
    await page.getByRole("listitem").filter({ hasText: `광고예요 ${t}` }).getByRole("button", { name: "처리 완료" }).click()
    await expect(page.getByText(`광고예요 ${t}`)).toHaveCount(0)

    await page.goto(pathOf(r.slug))
    await expect(page.getByText(`광고글${t}`)).toHaveCount(0)
    await expect(page.getByText("유효한 평가 1개")).toBeVisible() // 평가는 내려도 점수는 손대지 않는다
  })

  test("중복 가게를 합치면 평가가 옮겨지고 옛 주소는 남은 가게로 간다", async ({ page, context }) => {
    const t = tag()
    const keep = await createRestaurant({ name: `남길집${t}`, address: "서울 강서구 화곡동 3", district: "강서구", region: "화곡동", category: "만두" })
    const dup = await createRestaurant({ name: `남길 집${t}`, address: "서울 강서구 화곡동 3-1", district: "강서구", region: "화곡동", category: "만두" })
    const u = await createUser()
    await addReview(u.id, dup.id, 2, [await tagId("간이 센 편")], `옮겨질평가${t}`)

    const boss = await createUser()
    await makeAdmin(boss.id)
    await loginAs(context, boss)
    await page.goto("/admin")
    await page.getByLabel("없앨 가게 (중복)").fill(`http://localhost:3000${pathOf(dup.slug)}`)
    await page.getByLabel("남길 가게").fill(String(keep.id))
    await page.getByRole("button", { name: "두 가게 확인하기" }).click()
    await expect(page.getByRole("alert").filter({ hasText: "평가 1개를" })).toBeVisible()
    await page.getByRole("button", { name: "확인했어요. 합치기" }).click()
    await expect(page.getByRole("status").filter({ hasText: `${dup.id}번 가게를 ${keep.id}번 가게로 합쳤습니다` })).toBeVisible()

    await page.goto(pathOf(dup.slug))
    await expect(page).toHaveURL(new RegExp(`${encodeURIComponent(keep.slug)}$`))
    await expect(page.getByText(`옮겨질평가${t}`)).toBeVisible()

    const { data } = await admin.from("restaurant_list").select("id").eq("id", dup.id)
    expect(data).toEqual([]) // 합쳐진 가게는 목록·검색에서 빠진다
  })
})
