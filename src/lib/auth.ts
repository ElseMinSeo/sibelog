import "server-only"
import { redirect } from "next/navigation"
import { cache } from "react"
import { createClient } from "@/lib/supabase/server"

/** 로그인한 사람의 id (JWT 서명을 검증한다). 없으면 null. 한 요청 안에서는 한 번만 확인한다. */
export const getUserId = cache(async (): Promise<string | null> => {
  const supabase = await createClient()
  const { data } = await supabase.auth.getClaims()
  const sub = data?.claims?.sub
  return typeof sub === "string" ? sub : null
})

/** 로그인이 필요한 페이지에서. 안 했으면 로그인 화면으로 보내고, 끝나면 next로 돌아온다. */
export async function requireUserId(next: string): Promise<string> {
  const id = await getUserId()
  if (!id) redirect(`/login?next=${encodeURIComponent(next)}`)
  return id
}

export const isAdmin = cache(async (): Promise<boolean> => {
  if (!(await getUserId())) return false
  const supabase = await createClient()
  const { data } = await supabase.rpc("am_i_admin")
  return data === true
})
