import type { NextRequest } from "next/server"
import { contentSecurityPolicy, createNonce } from "@/lib/csp"
import { updateSession } from "@/lib/supabase/proxy"

export async function proxy(request: NextRequest) {
  // 요청 머리말의 CSP에서 Next.js가 nonce를 읽어 자기 스크립트·스타일에 붙인다. 그래서 요청과 응답 양쪽에 넣는다.
  const csp = contentSecurityPolicy({
    nonce: createNonce(),
    dev: process.env.NODE_ENV === "development",
    https: request.nextUrl.protocol === "https:",
    supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL,
    styleHashes: process.env.CSP_STYLE_HASHES,
  })
  request.headers.set("content-security-policy", csp)
  const response = await updateSession(request)
  response.headers.set("content-security-policy", csp)
  return response
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|manifest.webmanifest|sw.js|offline.html|api/cron|.*\\.(?:svg|png|jpg|jpeg|gif|webp|avif|ico|woff2)$).*)"],
}
