import "server-only"
import { createClient } from "@supabase/supabase-js"
import type { Database } from "@/lib/database.types"

// secret 키 클라이언트: RLS를 건너뛴다. 쓰기는 모두 이걸로, 서버 액션 안에서만
// (로그인 확인과 입력 검사를 마친 뒤에). 브라우저 코드에서 import하면 빌드가 실패한다.
export function createAdminClient() {
  return createClient<Database>(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
}
