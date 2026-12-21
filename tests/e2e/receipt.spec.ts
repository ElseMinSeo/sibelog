import { randomFillSync } from "node:crypto"
import { crc32, deflateSync } from "node:zlib"
import { expect, test, type Page } from "@playwright/test"
import { addReview, admin, createRestaurant, createUser, loginAs, makeAdmin, pathOf, tag, tagId } from "./helpers"

// 영수증 인증 (docs/plans/2026-12-16-receipt.md). 글자 읽기는 가짜 Vision 서버(fake-vision.mjs)가 대신한다.
// 가짜 서버의 '다음 글자'를 같이 쓰므로 차례대로 돌린다.
test.describe.configure({ mode: "serial" })

const VISION = "http://127.0.0.1:4010"

/** 잡음 픽셀 (줄마다 앞 1바이트는 PNG 필터 0). */
function noiseRaw(width = 120, height = 160) {
  const row = width * 3 + 1
  const raw = Buffer.alloc(row * height)
  for (let y = 0; y < height; y += 1) randomFillSync(raw, y * row + 1, width * 3)
  return raw
}

/** 사진마다 다른 PNG (같은 사진은 두 번 올릴 수 없다). 잡음이라 줄여도 겹치지 않는다. */
function noisePng(width = 120, height = 160, raw = noiseRaw(width, height)) {
  const chunk = (type: string, data: Buffer) => {
    const body = Buffer.concat([Buffer.from(type, "ascii"), data])
    const head = Buffer.alloc(4)
    head.writeUInt32BE(data.length)
    const crc = Buffer.alloc(4)
    crc.writeUInt32BE(crc32(body))
    return Buffer.concat([head, body, crc])
  }
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(width, 0)
  ihdr.writeUInt32BE(height, 4)
  ihdr[8] = 8 // 8비트
  ihdr[9] = 2 // RGB
  const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
  return Buffer.concat([signature, chunk("IHDR", ihdr), chunk("IDAT", deflateSync(raw)), chunk("IEND", Buffer.alloc(0))])
}

const todayKst = () => new Date(Date.now() + 9 * 3600_000).toISOString().slice(0, 10)
const receiptText = (name: string, approvalNo: string) =>
  [name, "서울 마포구 망원로 1", `${todayKst()} 12:30`, "김치찌개 1 9,000", "합계 9,000", `승인번호: ${approvalNo}`].join("\n")

async function nextVisionText(text: string) {
  const res = await fetch(`${VISION}/__next`, { method: "POST", body: text })
  expect(res.ok).toBe(true)
}

async function sendReceipt(page: Page, photo = noisePng()) {
  const panel = page.getByRole("region", { name: "영수증 인증", exact: true })
  await panel.getByRole("button", { name: /영수증 (다시 )?올리기/ }).click()
  const dialog = page.getByRole("dialog", { name: "영수증 올리기" })
  await dialog.getByLabel("영수증 사진").setInputFiles({ name: "receipt.png", mimeType: "image/png", buffer: photo })
  await expect(dialog.getByRole("img", { name: "고른 영수증 사진" })).toBeVisible()
  await dialog.getByRole("button", { name: "영수증 보내기" }).click()
  await expect(dialog).toBeHidden()
  return panel.getByRole("status")
}

/** 평가를 남긴 사용자와 그 가게. */
async function reviewed(name: string) {
  const user = await createUser()
  const place = await createRestaurant({ name, address: "서울 마포구 망원로 1", district: "마포구", region: "망원동", category: "국밥·탕" })
  await addReview(user.id, place.id, 4, [await tagId("재료가 좋음")])
  return { user, place }
}

test("가게 이름과 날짜가 읽히면 바로 인증되고, 평가 목록과 내 평가에 표시된다", async ({ page, context }) => {
  const t = tag()
  const { user, place } = await reviewed(`영수증국밥${t}`)
  await loginAs(context, user)
  await page.goto(pathOf(place.slug))
  const status = page.getByRole("region", { name: "영수증 인증", exact: true }).getByRole("status")
  await expect(status).toContainText("영수증을 올리면 내 평가에 '영수증 인증'이 붙어요")

  await nextVisionText(receiptText(`영수증국밥${t}`, `5${Date.now()}`.slice(0, 10)))
  await sendReceipt(page)
  await expect(page.getByText("영수증을 인증했어요.")).toBeVisible()
  await expect(status).toContainText("내 평가는 영수증으로 인증됐어요.")
  // 브라우저가 사진을 JPEG로 줄여 보냈고, 한국어로 읽으라고 했다
  const last = await (await fetch(`${VISION}/__last`)).json()
  expect(last).toMatchObject({ jpeg: true, languageHints: ["ko"] })

  await expect(page.getByText(/영수증 인증\s*1\s*개/)).toBeVisible()
  await expect(page.getByRole("list").getByText("영수증 인증", { exact: true })).toBeVisible()
  // 바로 인증되면 사진은 남기지 않는다
  const { data: photos } = await admin.storage.from("receipts").list(user.id)
  expect(photos ?? []).toHaveLength(0)

  await page.goto("/me")
  await expect(page.getByText(/· 영수증 인증/)).toBeVisible()
})

test("못 읽으면 운영자가 본다: 거절 이유가 보이고, 다시 올린 영수증을 인증한다", async ({ page, context, browser }) => {
  const t = tag()
  const { user, place } = await reviewed(`손글씨식당${t}`)
  const operator = await createUser()
  await makeAdmin(operator.id)
  await loginAs(context, user)
  await page.goto(pathOf(place.slug))

  await nextVisionText("")
  const status = await sendReceipt(page)
  await expect(page.getByText("영수증을 받았어요. 확인이 끝나면 표시됩니다.")).toBeVisible()
  await expect(status).toContainText("영수증을 확인하고 있어요.")
  await expect(page.getByRole("region", { name: "영수증 인증", exact: true }).getByRole("button")).toHaveCount(0)

  // 운영자: 사진을 보고 거절한다
  const opContext = await browser.newContext()
  const op = await opContext.newPage()
  await loginAs(opContext, operator)
  await op.goto("/admin")
  const item = op.getByRole("region", { name: /영수증 확인/ }).getByRole("listitem").filter({ hasText: `손글씨식당${t}` })
  await expect(item).toContainText("가게 이름 못 찾음, 날짜 못 찾음")
  const photo = item.getByRole("img", { name: `손글씨식당${t} 영수증 사진` })
  await expect.poll(() => photo.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0)
  await item.getByLabel("거절 이유").selectOption("글자를 읽을 수 없어요. 밝은 곳에서 다시 찍어 주세요.")
  await item.getByRole("button", { name: "거절하기" }).click()
  await expect(item).toHaveCount(0)
  // 결정하면 사진을 지운다
  expect((await admin.storage.from("receipts").list(user.id)).data ?? []).toHaveLength(0)

  await page.reload()
  await expect(status).toContainText("영수증을 인증하지 못했어요. 글자를 읽을 수 없어요.")
  await nextVisionText("")
  await sendReceipt(page)
  await expect(status).toContainText("영수증을 확인하고 있어요.")

  // 운영자: 날짜를 넣고 인증한다
  await op.reload()
  const again = op.getByRole("region", { name: /영수증 확인/ }).getByRole("listitem").filter({ hasText: `손글씨식당${t}` })
  await again.getByLabel("영수증 날짜").fill(todayKst())
  await again.getByRole("button", { name: "인증하기" }).click()
  await expect(again).toHaveCount(0)
  await opContext.close()

  await page.reload()
  await expect(status).toContainText("내 평가는 영수증으로 인증됐어요.")
  await expect(page.getByRole("list").getByText("영수증 인증", { exact: true })).toBeVisible()
})

test("같은 승인번호의 영수증은 다른 평가에 쓸 수 없다", async ({ page, context, browser }) => {
  const t = tag()
  const approval = `7${Date.now()}`.slice(0, 10)
  const first = await reviewed(`같은영수증${t}`)
  await loginAs(context, first.user)
  await page.goto(pathOf(first.place.slug))
  await nextVisionText(receiptText(`같은영수증${t}`, approval))
  await sendReceipt(page)
  await expect(page.getByText("영수증을 인증했어요.")).toBeVisible()

  // 다른 사람이 같은 영수증을 다시 찍어(사진은 다르다) 자기 평가에 올린다
  const second = await reviewed(`같은영수증${t}`)
  const otherContext = await browser.newContext()
  const other = await otherContext.newPage()
  await loginAs(otherContext, second.user)
  await other.goto(pathOf(second.place.slug))
  await nextVisionText(receiptText(`같은영수증${t}`, approval))
  const status = await sendReceipt(other)
  await expect(other.getByRole("region", { name: /Notifications/ }).getByText("영수증을 인증하지 못했어요. 이미 다른 평가에 쓴 영수증이에요.")).toBeVisible()
  await expect(status).toContainText("이미 다른 평가에 쓴 영수증이에요.")
  await expect(other.getByRole("region", { name: "영수증 인증", exact: true }).getByRole("button", { name: "영수증 다시 올리기" })).toBeVisible()
  expect((await admin.storage.from("receipts").list(second.user.id)).data ?? []).toHaveLength(0)
  await otherContext.close()
})

test("거의 같은 사진을 다른 평가에 올리면 다 읽혀도 바로 인증하지 않고, 운영자에게 살펴볼 점이 보인다", async ({ page, context, browser }) => {
  const t = tag()
  const raw = noiseRaw()
  const first = await reviewed(`지문식당${t}`)
  await loginAs(context, first.user)
  await page.goto(pathOf(first.place.slug))
  await nextVisionText(receiptText(`지문식당${t}`, `3${Date.now()}`.slice(0, 10)))
  await sendReceipt(page, noisePng(120, 160, raw))
  await expect(page.getByText("영수증을 인증했어요.")).toBeVisible()

  // 다른 사람이 그 사진을 한 점만 고쳐(파일은 다르다) 다른 가게 영수증으로 올린다
  const edited = Buffer.from(raw)
  edited[1] ^= 0xff
  const second = await reviewed(`지문다른집${t}`)
  const otherContext = await browser.newContext()
  const other = await otherContext.newPage()
  await loginAs(otherContext, second.user)
  await other.goto(pathOf(second.place.slug))
  await nextVisionText(receiptText(`지문다른집${t}`, `4${Date.now()}`.slice(0, 10)))
  const status = await sendReceipt(other, noisePng(120, 160, edited))
  await expect(other.getByText("영수증을 받았어요. 확인이 끝나면 표시됩니다.")).toBeVisible()
  await expect(status).toContainText("영수증을 확인하고 있어요.")
  await otherContext.close()

  const operator = await createUser()
  await makeAdmin(operator.id)
  const opContext = await browser.newContext()
  const op = await opContext.newPage()
  await loginAs(opContext, operator)
  await op.goto("/admin")
  const item = op.getByRole("region", { name: /영수증 확인/ }).getByRole("listitem").filter({ hasText: `지문다른집${t}` })
  await expect(item).toContainText(`가게 이름 찾음, 날짜 ${todayKst()}`)
  await expect(item.getByText("살펴볼 점")).toBeVisible()
  await expect(item.getByRole("listitem")).toHaveText(["다른 평가에 올라온 영수증 사진과 거의 같아요"])
  await opContext.close()
})
