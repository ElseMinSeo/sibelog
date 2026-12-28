import { createHash, randomUUID } from "node:crypto"
import { createClient } from "@supabase/supabase-js"
import { expect, test, type Page } from "@playwright/test"
import { createRestaurant, createUser, pathOf, tag } from "./helpers"

// 이메일 회원가입·로그인·비밀번호 찾기. 메일은 로컬 Supabase의 가짜 우편함(Mailpit)에서 읽는다.

const MAIL = "http://127.0.0.1:54324/api/v1"
const newEmail = () => `e2e-${randomUUID()}@test.local`

async function mails(to: string): Promise<{ ID: string }[]> {
  const res = await fetch(`${MAIL}/search?query=${encodeURIComponent(`to:"${to}"`)}`)
  return (await res.json()).messages
}

/** 그 주소로 온 count번째 메일의 6자리 번호 */
async function codeFrom(to: string, count = 1) {
  await expect.poll(async () => (await mails(to)).length).toBe(count)
  const { Text } = await (await fetch(`${MAIL}/message/${(await mails(to))[0].ID}`)).json()
  expect(Text).not.toContain("http") // 링크 없이 번호만 보낸다
  return /\b(\d{6})\b/.exec(Text)![1]
}

const anonClient = () =>
  createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, { auth: { persistSession: false } })

async function askCode(page: Page, email: string) {
  // 로그인 화면에도 "이메일" 칸이 있다. 화면이 넘어간 뒤에 적는다
  await expect(page.getByRole("button", { name: "확인 번호 받기" })).toBeVisible()
  await page.getByLabel("이메일").fill(email)
  const over14 = page.getByLabel("만 14세 이상이에요")
  if (await over14.count()) await over14.check()
  await page.getByRole("button", { name: "확인 번호 받기" }).click()
  await expect(page.getByRole("status").filter({ hasText: email })).toBeVisible()
}

test("이메일로 가입하면 보던 평가 화면으로 돌아가고, 로그아웃한 뒤 다시 로그인할 수 있다 @desktop", async ({ page }) => {
  const t = tag()
  const email = newEmail()
  const r = await createRestaurant({ name: `가입만두${t}`, address: "서울 마포구 망원동 9", district: "마포구", region: "망원동", category: "만두" })

  await page.goto(pathOf(r.slug, "/review"))
  await expect(page).toHaveURL(/\/login\?next=/)
  await expect(page.getByText("체험 계정")).toHaveCount(0)
  await page.getByRole("link", { name: "회원가입" }).click()
  await askCode(page, email)

  // 틀린 번호와 짧은 비밀번호는 막고, 적은 것은 남는다
  await page.getByLabel("메일로 받은 번호").fill("000000")
  await page.getByLabel("비밀번호").fill("mandu-pass-1")
  await page.getByRole("button", { name: "가입 마치기" }).click()
  await expect(page.getByText("번호가 맞지 않거나 시간이 지났어요.", { exact: false })).toBeVisible()
  await expect(page.getByLabel("비밀번호")).toHaveValue("mandu-pass-1")

  await page.getByLabel("메일로 받은 번호").fill(await codeFrom(email))
  await page.getByRole("button", { name: "가입 마치기" }).click()
  await expect(page.getByRole("dialog").getByRole("heading", { name: `가입만두${t}` })).toBeVisible()

  await page.goto("/me")
  await expect(page.getByText(/^평가자-[0-9a-f]{6}$/)).toBeVisible()
  await expect(page.getByText(email)).toHaveCount(0)
  await page.getByRole("button", { name: "로그아웃" }).click()
  await expect(page).toHaveURL("/")

  await page.goto("/login?next=%2Fme")
  await page.getByLabel("이메일").fill(email.toUpperCase())
  await page.getByLabel("비밀번호").fill("wrong-pass-1")
  await page.getByRole("button", { name: "이메일로 로그인" }).click()
  await expect(page.getByText("이메일이나 비밀번호가 맞지 않아요.")).toBeVisible()
  await page.getByLabel("비밀번호").fill("mandu-pass-1")
  await page.getByRole("button", { name: "이메일로 로그인" }).click()
  await expect(page).toHaveURL("/me")
})

test("누가 내 이메일로 먼저 가입을 걸어 두어도, 내가 확인하면 그 사람의 비밀번호로는 못 들어온다", async ({ page }) => {
  const email = newEmail()
  expect((await anonClient().auth.signUp({ email, password: "attacker-pass-1" })).error).toBeNull()
  await codeFrom(email)
  await page.waitForTimeout(1100) // 로컬 메일 간격 1초

  await page.goto("/signup")
  await askCode(page, email)
  await page.getByLabel("메일로 받은 번호").fill(await codeFrom(email, 2))
  await page.getByLabel("비밀번호").fill("owner-pass-22")
  await page.getByRole("button", { name: "가입 마치기" }).click()
  await expect(page).toHaveURL("/")

  expect((await anonClient().auth.signInWithPassword({ email, password: "attacker-pass-1" })).error?.code).toBe("invalid_credentials")
  expect((await anonClient().auth.signInWithPassword({ email, password: "owner-pass-22" })).error).toBeNull()
})

test("비밀번호를 찾으면 새 비밀번호로 바뀌고 다른 기기의 로그인은 끊긴다", async ({ page }) => {
  const user = await createUser()
  const other = anonClient()
  await other.auth.signInWithPassword(user)

  await page.goto("/login?next=%2Fme")
  await page.getByRole("link", { name: "비밀번호 찾기" }).click()
  await askCode(page, user.email)
  await page.getByLabel("메일로 받은 번호").fill(await codeFrom(user.email))
  await page.getByLabel("새 비밀번호").fill("brand-new-pass")
  await page.getByRole("button", { name: "비밀번호 바꾸고 로그인" }).click()
  await expect(page).toHaveURL("/me")

  expect((await other.auth.refreshSession()).error).not.toBeNull()
  expect((await anonClient().auth.signInWithPassword(user)).error?.code).toBe("invalid_credentials")
  expect((await anonClient().auth.signInWithPassword({ email: user.email, password: "brand-new-pass" })).error).toBeNull()
})

test("이미 가입한 이메일로 회원가입해도 번호가 오고, 그 번호로 비밀번호를 새로 정해 들어온다", async ({ page }) => {
  const user = await createUser()
  await page.goto("/signup?next=%2Fme")
  await askCode(page, user.email)
  await page.getByLabel("메일로 받은 번호").fill(await codeFrom(user.email))
  await page.getByLabel("비밀번호").fill("again-pass-55")
  await page.getByRole("button", { name: "가입 마치기" }).click()
  await expect(page).toHaveURL("/me")
  expect((await anonClient().auth.signInWithPassword(user)).error?.code).toBe("invalid_credentials")
})

test("가입한 적 없는 이메일로 비밀번호를 찾으면 화면은 똑같고 메일은 가지 않는다", async ({ page }) => {
  const stranger = newEmail()
  await page.goto("/login/reset")
  await askCode(page, stranger)
  expect(await mails(stranger)).toHaveLength(0)
})

test("번호 대신 링크만 온 메일: 링크를 누르면 비밀번호를 정하고 바로 로그인된다", async ({ page }) => {
  const email = newEmail()
  await page.goto("/signup")
  await askCode(page, email)
  await page.context().clearCookies() // 메일 앱처럼 다른 브라우저에서 연 셈

  // 로컬 메일에는 번호만 있어서, Supabase 기본 메일에 들어가는 링크를 그 번호로 똑같이 만든다
  const token = createHash("sha224").update(email + (await codeFrom(email))).digest("hex")
  const link = new URL("/auth/v1/verify", process.env.NEXT_PUBLIC_SUPABASE_URL!)
  link.search = String(new URLSearchParams({ token, type: "signup", redirect_to: "http://localhost:3000/auth/link?next=/me" }))
  await page.goto(link.href)
  await expect(page).toHaveURL("/auth/link?next=/me") // 주소에 토큰이 남지 않는다
  await expect(page.getByText(email)).toBeVisible()
  await page.getByLabel("새 비밀번호").fill("link-pass-77")
  await page.getByRole("button", { name: "비밀번호 정하고 로그인" }).click()
  await expect(page).toHaveURL("/me")
  expect((await anonClient().auth.signInWithPassword({ email, password: "link-pass-77" })).error).toBeNull()
})

test("오래된 링크나 가짜 토큰으로는 비밀번호를 못 정한다", async ({ page }) => {
  await page.goto("/auth/link#error=access_denied&error_code=otp_expired")
  await expect(page.getByText("링크가 맞지 않거나 시간이 지났어요.", { exact: false })).toBeVisible()
  await expect(page.getByRole("link", { name: "메일 다시 받기" })).toBeVisible()

  const user = await createUser()
  const payload = Buffer.from(JSON.stringify({ sub: user.id, email: user.email, exp: 9999999999 })).toString("base64url")
  await page.goto("/") // 같은 주소에서 # 뒤만 바뀌면 새로 열리지 않는다
  await page.goto(`/auth/link#access_token=eyJhbGciOiJIUzI1NiJ9.${payload}.AAAA`)
  await page.getByLabel("새 비밀번호").fill("hacker-pass-1")
  await page.getByRole("button", { name: "비밀번호 정하고 로그인" }).click()
  await expect(page.getByText("링크가 맞지 않거나 시간이 지났어요.", { exact: false })).toBeVisible()
  expect((await anonClient().auth.signInWithPassword(user)).error).toBeNull()
})

test("이메일 확인을 안 마친 사람이 로그인하면 번호를 다시 받는 길을 알려 준다", async ({ page }) => {
  const email = newEmail()
  await anonClient().auth.signUp({ email, password: "half-done-pass" })
  await page.goto("/login")
  await page.getByLabel("이메일").fill(email)
  await page.getByLabel("비밀번호").fill("half-done-pass")
  await page.getByRole("button", { name: "이메일로 로그인" }).click()
  await page.getByRole("link", { name: "회원가입에서 번호 다시 받기" }).click()
  await expect(page).toHaveURL(/\/signup/)
})
