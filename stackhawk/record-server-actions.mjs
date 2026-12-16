// HawkScan용 준비: 스캔 사용자를 만들고, 서버 액션 요청을 실제 브라우저로 한 번씩 보내 HAR로 남긴다.
//
// 왜: 쓰기는 모두 서버 액션이다. 서버 액션은 화면 주소로 가는 POST + Next-Action 헤더(빌드마다 바뀌는 id)라
// 스캐너가 링크를 따라가서는 찾지 못한다. 그래서 진짜 요청을 녹화해 stackhawk.yml 의 hawk.spider.har 로 넣는다.
// 액션 id가 빌드마다 바뀌므로 `next build` 를 새로 할 때마다 다시 돌린다.
//
// 준비: npx supabase start, .env.local, 앱이 http://localhost:3000 에서 떠 있을 것 (next build && next start)
// 실행: SCAN_USER_PASSWORD=<아무 긴 값> node stackhawk/record-server-actions.mjs
// 결과: stackhawk/har/server-actions.har (커밋하지 않는다)
//
// 녹화하지 않는 것: 로그아웃·계정 지우기·체험 로그인 (스캐너가 되풀이하면 스캔 세션이 끊기거나 익명 계정 한도를 다 쓴다).
// 운영자 액션은 운영자 계정으로 녹화하지만, 스캔은 보통 사용자로 다시 보내므로 "운영자만" 검사를 시험하게 된다.

import { execFileSync } from "node:child_process"
import { randomFillSync, randomUUID } from "node:crypto"
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { crc32, deflateSync } from "node:zlib"
import { createServerClient } from "@supabase/ssr"
import { createClient } from "@supabase/supabase-js"
import { chromium } from "@playwright/test"

process.loadEnvFile(".env.local")

const BASE = process.env.SCAN_APP_HOST ?? "http://localhost:3000"
const url = process.env.NEXT_PUBLIC_SUPABASE_URL
const DB_URL = process.env.SCAN_DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres"
const SCAN_EMAIL = process.env.SCAN_USER_EMAIL ?? "hawkscan@test.local"
const SCAN_PASSWORD = process.env.SCAN_USER_PASSWORD
const OUT_DIR = "stackhawk/har"
const OUT = `${OUT_DIR}/server-actions.har`
const SKIP_ACTIONS = new Set(["signOut", "deleteAccount", "signInDemo"])

if (!url?.includes("127.0.0.1") && !url?.includes("localhost")) {
  throw new Error("로컬 Supabase에서만 돌린다 (운영 DB에 스캔 사용자·데이터를 만들지 않게)")
}
if (!SCAN_PASSWORD || SCAN_PASSWORD.length < 12) throw new Error("SCAN_USER_PASSWORD (12자 이상)를 넣어 주세요")

const admin = createClient(url, process.env.SUPABASE_SECRET_KEY, { auth: { persistSession: false, autoRefreshToken: false } })

async function ensureUser(email, password) {
  const { data, error } = await admin.auth.admin.listUsers({ perPage: 1000 })
  if (error) throw error
  const found = data.users.find((u) => u.email === email)
  if (found) {
    const { error: e } = await admin.auth.admin.updateUserById(found.id, { password })
    if (e) throw e
    return found.id
  }
  const { data: created, error: e } = await admin.auth.admin.createUser({ email, password, email_confirm: true })
  if (e) throw e
  return created.user.id
}

/** 앱이 쓰는 @supabase/ssr 쿠키를 그대로 만든다 (tests/e2e/helpers.ts 의 loginAs와 같은 방식). */
async function sessionCookies(email, password) {
  const jar = new Map()
  const supabase = createServerClient(url, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, {
    cookies: {
      getAll: () => [...jar].map(([name, value]) => ({ name, value })),
      setAll: (cookies) => cookies.forEach(({ name, value }) => jar.set(name, value)),
    },
  })
  const { error } = await supabase.auth.signInWithPassword({ email, password })
  if (error) throw error
  const host = new URL(BASE).hostname
  return [...jar].map(([name, value]) => ({ name, value, domain: host, path: "/", sameSite: "Lax" }))
}

function noisePng(width = 120, height = 160) {
  const row = width * 3 + 1
  const raw = Buffer.alloc(row * height)
  for (let y = 0; y < height; y += 1) randomFillSync(raw, y * row + 1, width * 3)
  const chunk = (type, data) => {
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
  ihdr[8] = 8
  ihdr[9] = 2
  const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
  return Buffer.concat([signature, chunk("IHDR", ihdr), chunk("IDAT", deflateSync(raw)), chunk("IEND", Buffer.alloc(0))])
}

/** 끝난 요청 하나를 HAR 1.2 항목으로. 쿠키는 빼고, 응답 본문은 넣지 않는다 (가져오기에는 요청만 쓰인다). */
async function toEntry(req) {
  const res = await req.response()
  if (!res) return null
  const noCookie = (h) => !["cookie", "set-cookie"].includes(h.name.toLowerCase())
  const reqHeaders = (await req.headersArray()).filter(noCookie)
  const body = req.postDataBuffer()
  const mime = reqHeaders.find((h) => h.name.toLowerCase() === "content-type")?.value ?? ""
  const u = new URL(req.url())
  const resHeaders = (await res.headersArray()).filter(noCookie)
  return {
    startedDateTime: new Date().toISOString(),
    time: 0,
    request: {
      method: req.method(),
      url: req.url(),
      httpVersion: "HTTP/1.1",
      cookies: [],
      headers: reqHeaders,
      queryString: [...u.searchParams].map(([name, value]) => ({ name, value })),
      ...(body ? { postData: { mimeType: mime, text: body.toString("utf8") } } : {}),
      headersSize: -1,
      bodySize: body ? body.length : 0,
    },
    response: {
      status: res.status(),
      statusText: res.statusText(),
      httpVersion: "HTTP/1.1",
      cookies: [],
      headers: resHeaders,
      content: { size: 0, mimeType: resHeaders.find((h) => h.name.toLowerCase() === "content-type")?.value ?? "" },
      redirectURL: "",
      headersSize: -1,
      bodySize: -1,
    },
    cache: {},
    timings: { send: 0, wait: 0, receive: 0 },
  }
}

const done = []
async function step(name, fn) {
  try {
    await fn()
    done.push(`ok   ${name}`)
  } catch (e) {
    done.push(`FAIL ${name}: ${String(e?.message ?? e).split("\n")[0]}`)
  }
  console.log(done.at(-1))
}

async function restaurants() {
  const { data, error } = await admin.from("restaurants").select("id, slug").is("merged_into", null).eq("business_status", "open").order("id").limit(3)
  if (error) throw error
  if (data.length < 2) throw new Error("영업 중인 가게가 2곳 이상 필요하다 (npm run import:public-data -- tests/fixtures/public-data/sample-utf8.csv)")
  return data
}

const path = (slug, sub = "") => `/r/${encodeURIComponent(slug)}${sub}`
const T = 15_000

async function saveReview(page, slug, score, comment) {
  await page.goto(path(slug, "/review"))
  const sheet = page.getByRole("dialog")
  await sheet.getByRole("group", { name: "맛 점수" }).getByText(String(score), { exact: true }).click({ timeout: T })
  const chips = sheet.getByRole("group", { name: /맛 태그|이유/ }).getByRole("checkbox")
  // 체크박스는 눈에 안 보이는 input이라 라벨 쪽을 누른 것처럼 체크한다
  if (await chips.count()) await chips.first().check({ force: true })
  // 이미 남긴 평가를 고칠 때는 코멘트 칸이 처음부터 열려 있다
  const field = sheet.getByLabel("한 줄 코멘트")
  if (!(await field.isVisible())) await sheet.getByRole("button", { name: "더 남기기 (선택)" }).click()
  await field.fill(comment)
  await sheet.getByRole("button", { name: /평가 (저장하기|고치기)/ }).click()
  await page.getByText(/평가를 (저장|고쳤)/).waitFor({ timeout: T })
}

async function main() {
  const [a, b] = await restaurants()
  const scanUserId = await ensureUser(SCAN_EMAIL, SCAN_PASSWORD)
  const opEmail = "hawkscan-operator@test.local"
  const opPassword = `pw-${randomUUID()}`
  const opId = await ensureUser(opEmail, opPassword)
  execFileSync("psql", [DB_URL, "-qc", `insert into private.admins (user_id) values ('${opId}') on conflict do nothing`])
  // 지난 녹화에서 숨긴 운영자 평가를 다시 보이게 한다 (숨긴 평가에는 '신고' 버튼이 없다)
  await admin.from("reviews").update({ is_hidden: false }).eq("user_id", opId)
  // 지난 스캔이 다시 보낸 신고가 쌓이면 시간당 10건 제한에 걸려 신고 창이 닫히지 않는다. 스캔 사용자의 신고를 비운다
  await admin.from("reports").delete().eq("reporter_id", scanUserId)

  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined })
  // Playwright의 recordHar는 스트리밍 응답(RSC) 때문에 context.close()에서 멈춘다. 끝난 요청을 직접 모은다.
  const pending = []
  const consoleErrors = []
  const contextFor = async (cookies) => {
    const context = await browser.newContext({ baseURL: BASE, locale: "ko-KR", timezoneId: "Asia/Seoul" })
    context.setDefaultTimeout(T)
    await context.addCookies(cookies)
    context.on("requestfinished", (req) => pending.push(toEntry(req).catch(() => null)))
    // 화면 오류(CSP 위반 포함)가 나면 녹화가 실제 흐름을 못 탔을 수 있다. 끝에 함께 보여 준다.
    context.on("console", (m) => m.type() === "error" && consoleErrors.push(m.text().replace(/'nonce-[^']+'/g, "'nonce-…'").slice(0, 300)))
    return context
  }

  // 1) 운영자가 먼저 평가를 하나 남긴다 (보통 사용자가 '신고'할 평가)
  const op = await contextFor(await sessionCookies(opEmail, opPassword))
  const opPage = await op.newPage()
  await step("operator: saveReview", () => saveReview(opPage, b.slug, 3, "운영자 시험 평가"))

  // 2) 보통 사용자(스캔 사용자)로 쓰기 액션을 하나씩
  const user = await contextFor(await sessionCookies(SCAN_EMAIL, SCAN_PASSWORD))
  const page = await user.newPage()
  await step("user: home + theme", async () => {
    await page.goto("/")
    const toggle = page.getByRole("button", { name: /테마로 바꾸기/ })
    if (await toggle.count()) await toggle.first().click()
  })
  await step("user: search", () => page.goto(`/search?q=${encodeURIComponent("시험")}`))
  await step("user: report restaurant", async () => {
    await page.goto(path(a.slug))
    await page.getByRole("button", { name: "가게 정보 정정 요청" }).first().click({ timeout: T })
    await page.getByRole("dialog").getByRole("textbox").fill("전화번호가 바뀌었어요")
    await page.getByRole("button", { name: "보내기" }).click()
    await page.getByRole("dialog").waitFor({ state: "hidden", timeout: T })
  })
  await step("user: report review", async () => {
    await page.goto(path(b.slug))
    await page.getByRole("button", { name: "신고", exact: true }).first().click({ timeout: T })
    await page.getByRole("dialog").getByRole("textbox").fill("광고 같아요")
    await page.getByRole("button", { name: "보내기" }).click()
    await page.getByRole("dialog").waitFor({ state: "hidden", timeout: T })
  })
  await step("user: startReview + saveReview", () => saveReview(page, a.slug, 4, "국물이 진하다"))
  await step("user: uploadReceipt", async () => {
    await page.goto(path(a.slug))
    const panel = page.getByRole("region", { name: "영수증 인증", exact: true })
    await panel.getByRole("button", { name: /영수증 (다시 )?올리기/ }).click({ timeout: T })
    const dialog = page.getByRole("dialog", { name: "영수증 올리기" })
    await dialog.getByLabel("영수증 사진").setInputFiles({ name: "receipt.png", mimeType: "image/png", buffer: noisePng() })
    await dialog.getByRole("button", { name: "영수증 보내기" }).click()
    await panel.getByRole("status").waitFor({ timeout: T })
  })
  await step("user: addRestaurant", async () => {
    await page.goto("/add")
    await page.getByText("아니요", { exact: true }).click({ timeout: T })
    await page.getByLabel("가게 이름").fill(`스캔식당 ${randomUUID().slice(0, 6)}`)
    await page.getByLabel("주소").fill("서울 마포구 망원로 1 (망원동)")
    await page.getByLabel("음식 분류").selectOption({ index: 1 })
    await page.getByText("1만원대").click()
    await page.getByRole("button", { name: "가게 등록하기" }).click()
    const again = page.getByRole("button", { name: "다른 가게예요. 그래도 등록하기" })
    await Promise.race([page.waitForURL(/\/r\//, { timeout: T }), again.waitFor({ timeout: T }).then(() => again.click())])
  })
  await step("user: changeNickname", async () => {
    await page.goto("/me")
    await page.getByRole("button", { name: "닉네임 바꾸기" }).click({ timeout: T })
    const dialog = page.getByRole("dialog", { name: "닉네임 바꾸기" })
    await dialog.getByLabel("새 닉네임").fill(`스캔${randomUUID().slice(0, 4)}`)
    await dialog.getByRole("button", { name: "바꾸기" }).click()
    await page.waitForTimeout(1500)
  })

  // 3) 운영자 액션 (보통 사용자의 신고·영수증을 처리)
  await step("operator: admin actions", async () => {
    await opPage.goto("/admin")
    const reviewReport = opPage.getByRole("listitem").filter({ hasText: "광고 같아요" }).first()
    await reviewReport.getByRole("button", { name: "이 평가 숨기기" }).click({ timeout: T })
    await opPage.waitForTimeout(1000)
    await opPage.getByRole("listitem").filter({ hasText: "광고 같아요" }).first().getByRole("button", { name: "처리 완료" }).click({ timeout: T })
    await opPage.waitForTimeout(1000)
  })
  await step("operator: decideReceipt", async () => {
    const item = opPage.getByRole("region", { name: /영수증 확인/ }).getByRole("listitem").first()
    await item.getByLabel("거절 이유").selectOption({ index: 1 }, { timeout: T })
    await item.getByRole("button", { name: "거절하기" }).click()
    await opPage.waitForTimeout(1000)
  })
  await step("operator: saveExposure", async () => {
    await opPage.getByRole("region", { name: "밤·낮 추천 비중" }).getByRole("button", { name: "비중 저장하기" }).click({ timeout: T })
    await opPage.waitForTimeout(1000)
  })
  await step("operator: mergeRestaurants (미리보기만)", async () => {
    await opPage.getByLabel("없앨 가게 (중복)").fill(String(a.id))
    await opPage.getByLabel("남길 가게").fill(String(b.id))
    await opPage.getByRole("button", { name: "두 가게 확인하기" }).click()
    await opPage.getByRole("button", { name: "확인했어요. 합치기" }).waitFor({ timeout: T })
  })
  await step("operator: recomputeScores", async () => {
    await opPage.getByRole("button", { name: "지금 다시 계산하기" }).click({ timeout: T })
    await opPage.waitForTimeout(1500)
  })

  const recorded = (await Promise.all(pending)).filter(Boolean)
  await browser.close()

  // 4) 다듬는다: 앱 주소만, 정적 파일 빼기, 위험한 액션 빼기 (쿠키는 toEntry에서 이미 뺐다. 스캔은 자기 로그인 쿠키를 붙인다)
  const manifest = JSON.parse(readFileSync(".next/server/server-reference-manifest.json", "utf8"))
  const actionName = new Map(Object.entries(manifest.node).map(([id, v]) => [id, v.exportedName ?? v.name]))
  const origin = new URL(BASE).origin
  const entries = []
  const seen = new Map()
  for (const e of recorded) {
    const u = new URL(e.request.url)
    if (!u.protocol.startsWith("http") || u.origin !== origin || u.pathname.startsWith("/_next/") || /\.(png|svg|ico|woff2?|css|js)$/.test(u.pathname)) continue
    // RSC 미리 불러오기(?_rsc=)는 같은 화면을 또 부를 뿐이라 뺀다. 화면은 스파이더와 명세가 따로 찾는다
    if (u.searchParams.has("_rsc")) continue
    const action = e.request.headers.find((h) => h.name.toLowerCase() === "next-action")?.value
    const name = action ? actionName.get(action) : undefined
    if (name && SKIP_ACTIONS.has(name)) continue
    entries.push(e)
    if (name) seen.set(name, (seen.get(name) ?? 0) + 1)
  }
  rmSync(OUT_DIR, { recursive: true, force: true })
  mkdirSync(OUT_DIR, { recursive: true })
  writeFileSync(OUT, JSON.stringify({ log: { version: "1.2", creator: { name: "record-server-actions", version: "1" }, entries } }))

  console.log(`\n${OUT}: ${entries.length}개 요청, 서버 액션 ${seen.size}/${actionName.size - SKIP_ACTIONS.size}종`)
  for (const [name, n] of [...seen].sort()) console.log(`  ${name} ×${n}`)
  const missing = [...actionName.values()].filter((n) => !seen.has(n) && !SKIP_ACTIONS.has(n))
  if (missing.length) console.log(`  빠짐: ${missing.join(", ")}`)
  if (consoleErrors.length) {
    console.log(`\n브라우저 콘솔 오류 ${consoleErrors.length}건:`)
    for (const [text, n] of Object.entries(Object.groupBy(consoleErrors, (t) => t))) console.log(`  ×${n.length} ${text}`)
  }
  console.log(`\n스캔 사용자: ${SCAN_EMAIL} (${scanUserId})`)
}

await main()
process.exit(0) // supabase 클라이언트의 타이머가 남아 있어도 끝낸다
