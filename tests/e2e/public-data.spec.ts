import { expect, test } from "@playwright/test"
import { addReview, admin, createRestaurant, createUser, E2E_MARK, loginAs, pathOf, tag, tagId } from "./helpers"

// 공공데이터 가게와 지도 (SPEC §7-1)

// 진짜 카카오 지도 스크립트 대신: 받은 좌표를 지도 칸의 data- 속성에 적는다
const FAKE_KAKAO_SDK = `
window.kakao = { maps: {
  load: function (cb) { cb() },
  LatLng: function (lat, lng) { this.lat = lat; this.lng = lng },
  Map: function (el, o) { this.el = el; el.dataset.center = o.center.lat + "," + o.center.lng },
  Marker: function (o) { o.map.el.dataset.marker = o.position.lat + "," + o.position.lng },
} }`

test("공공데이터 가게: 지도에 핀이 꽂히고, 카카오맵 링크와 출처가 보인다 @desktop", async ({ page }) => {
  const sdkRequests: string[] = []
  await page.route("https://dapi.kakao.com/**", (route) => {
    sdkRequests.push(route.request().url())
    return route.fulfill({ contentType: "application/javascript", body: FAKE_KAKAO_SDK })
  })
  const t = tag()
  const r = await createRestaurant(
    { name: `시청식당${t}`, address: "서울특별시 중구 세종대로 110 (태평로1가)", district: "중구", region: "태평로1가", category: "찌개·백반" },
    { source: "public_data", license_no: `E2E-${t}`, lat: 37.5663196, lng: 126.9779402, price_band: null },
  )

  await page.goto(pathOf(r.slug))
  const map = page.getByRole("img", { name: `시청식당${t} 위치 지도` })
  await expect(map).toHaveAttribute("data-marker", "37.5663196,126.9779402")
  expect(sdkRequests[0]).toMatch(/appkey=[^&]+&autoload=false/)

  const link = page.getByRole("link", { name: "카카오맵에서 보기" })
  await expect(link).toHaveAttribute("href", `https://map.kakao.com/link/map/${encodeURIComponent(`시청식당${t}`)},37.5663196,126.9779402`)
  await expect(link).toHaveAttribute("target", "_blank")
  await expect(page.getByText("「서울시 일반음식점 인허가 정보」")).toBeVisible()
  // 가격대가 없는 공공데이터 가게도 깨지지 않는다
  await expect(page.getByText("찌개·백반 · 중구 태평로1가")).toBeVisible()
})

test("좌표가 없는 가게는 지도 없이 주소로 카카오맵을 찾는다", async ({ page }) => {
  await page.route("https://dapi.kakao.com/**", (route) => route.fulfill({ contentType: "application/javascript", body: FAKE_KAKAO_SDK }))
  const r = await createRestaurant({ name: `좌표없는집${tag()}`, address: "서울 마포구 망원동 3", district: "마포구", region: "망원동", category: "만두" })

  await page.goto(pathOf(r.slug))
  await expect(page.getByRole("link", { name: "카카오맵에서 보기" })).toHaveAttribute(
    "href",
    `https://map.kakao.com/link/search/${encodeURIComponent(`서울 마포구 망원동 3 ${E2E_MARK}`)}`,
  )
  await expect(page.getByRole("img", { name: /위치 지도/ })).toHaveCount(0)
  await expect(page.getByText("「서울시 일반음식점 인허가 정보」")).toHaveCount(0)
})

test("폐업한 가게: 지난 평가는 보이고 새 평가는 받지 않는다. 검색에는 폐업 표시", async ({ page, context }) => {
  const t = tag()
  const r = await createRestaurant(
    { name: `문닫은국수${t}`, address: "서울특별시 마포구 망원로 5 (망원동)", district: "마포구", region: "망원동", category: "냉면·국수" },
    { source: "public_data", license_no: `E2E-${t}` },
  )
  const u = await createUser()
  await addReview(u.id, r.id, 3, [await tagId("간이 정확함")], "면이 쫄깃했다")
  // 다시 가져오기에서 폐업으로 바뀐 것처럼
  const { error } = await admin.rpc("import_public_restaurants", {
    p_rows: [
      {
        license_no: `E2E-${t}`,
        name: `문닫은국수${t}`,
        address: `서울특별시 마포구 망원로 5 (망원동) ${E2E_MARK}`,
        district: "마포구",
        region: "망원동",
        lat: null,
        lng: null,
        category_id: null,
        business_status: "closed",
      },
    ],
  })
  expect(error).toBeNull()

  await loginAs(context, u)
  await page.goto(pathOf(r.slug))
  await expect(page.getByRole("status").filter({ hasText: "폐업한 가게입니다" })).toBeVisible()
  await expect(page.getByText("면이 쫄깃했다")).toBeVisible()
  await expect(page.getByRole("button", { name: /평가 (남기기|고치기)/ })).toHaveCount(0)
  await expect(page.getByRole("link", { name: /평가 (남기기|고치기)/ })).toHaveCount(0)

  // 옛 평가 링크로 와도 가게 화면으로
  await page.goto(pathOf(r.slug, "/review"))
  await expect(page).toHaveURL(new RegExp(`${encodeURIComponent(r.slug)}$`))
  await expect(page.getByRole("dialog")).toHaveCount(0)

  await page.goto(`/search?q=${encodeURIComponent(`문닫은국수${t}`)}`)
  await expect(page.getByRole("link", { name: new RegExp(`문닫은국수${t}`) })).toContainText("폐업")
})

test("가게 등록: 공공데이터에 있는 가게면 먼저 알려 준다 (구에 가게가 많아도)", async ({ page, context }) => {
  const t = tag()
  const existing = await createRestaurant(
    { name: `(주)연희손만두${t}`, address: "서울특별시 서대문구 연희로 1 (연희동)", district: "서대문구", region: "연희동", category: "만두" },
    { source: "public_data", license_no: `E2E-${t}` },
  )
  await loginAs(context, await createUser())

  await page.goto("/add")
  await page.getByText("아니요", { exact: true }).click()
  await page.getByLabel("가게 이름").fill(`연희 손만두${t}`)
  await page.getByLabel("주소").fill(`서울 서대문구 연희동 1 ${E2E_MARK}`)
  await page.getByLabel("음식 분류").selectOption({ label: "만두" })
  await page.getByText("1만원대").click()
  await page.getByRole("button", { name: "가게 등록하기" }).click()

  const warning = page.getByRole("alert").filter({ hasText: "비슷한 이름의 가게가 있습니다" })
  await expect(warning.getByRole("link", { name: new RegExp(`연희손만두${t}`) })).toHaveAttribute("href", pathOf(existing.slug))
})
