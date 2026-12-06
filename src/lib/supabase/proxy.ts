import { createServerClient } from "@supabase/ssr"
import { NextResponse, type NextRequest } from "next/server"

// 로그인이 필요한 경로. 진짜 확인은 각 페이지와 서버 액션이 다시 한다.
const PROTECTED = [/^\/me(\/|$)/, /^\/add(\/|$)/, /^\/admin(\/|$)/, /^\/r\/[^/]+\/review\/?$/]

export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request })

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
          response = NextResponse.next({ request })
          cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options))
        },
      },
    },
  )

  // createServerClient와 getClaims() 사이에 다른 코드를 넣지 않는다 (세션 갱신).
  const { data } = await supabase.auth.getClaims()

  const path = request.nextUrl.pathname
  if (!data?.claims && PROTECTED.some((re) => re.test(path))) {
    const url = request.nextUrl.clone()
    url.pathname = "/login"
    url.search = `?next=${encodeURIComponent(path + request.nextUrl.search)}`
    const redirect = NextResponse.redirect(url)
    response.cookies.getAll().forEach((c) => redirect.cookies.set(c))
    return redirect
  }
  return response
}
