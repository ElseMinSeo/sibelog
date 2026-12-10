"use server"

import { headers } from "next/headers"
import { redirect } from "next/navigation"
import { demoLoginEnabled, isLoginProvider } from "@/lib/auth-providers"
import { createClient } from "@/lib/supabase/server"
import { safeNextPath } from "@/lib/url"

/** 카카오·구글·애플 로그인 시작. 그 회사 로그인 화면으로 보냈다가 /auth/callback으로 돌아온다. */
export async function signIn(fd: FormData) {
  const next = safeNextPath(String(fd.get("next") ?? "/"))
  const provider = fd.get("provider")
  if (!isLoginProvider(provider)) redirect(`/login?error=start&next=${encodeURIComponent(next)}`)
  const origin = process.env.NEXT_PUBLIC_SITE_URL ?? (await headers()).get("origin") ?? ""
  const supabase = await createClient()
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider,
    options: { redirectTo: `${origin}/auth/callback?next=${encodeURIComponent(next)}` },
  })
  if (error || !data.url) {
    console.error("signIn", provider, error)
    redirect(`/login?error=start&next=${encodeURIComponent(next)}`)
  }
  redirect(data.url)
}

/** 데모 전용 체험 로그인. 이 브라우저에만 남는 익명 계정을 만든다. */
export async function signInDemo(fd: FormData) {
  const next = safeNextPath(String(fd.get("next") ?? "/"))
  if (!demoLoginEnabled()) redirect(`/login?error=start&next=${encodeURIComponent(next)}`)
  const supabase = await createClient()
  const { error } = await supabase.auth.signInAnonymously()
  if (error) {
    console.error("signInDemo", error)
    redirect(`/login?error=demo&next=${encodeURIComponent(next)}`)
  }
  redirect(next)
}

export async function signOut() {
  const supabase = await createClient()
  await supabase.auth.signOut()
  redirect("/")
}
