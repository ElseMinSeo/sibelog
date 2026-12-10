// 로그인 방법. 버튼 순서도 이 순서. 실제로 켜고 끄는 것은 Supabase 대시보드(운영)나
// supabase/config.jsonc(로컬)에서 한다. 여기 있어도 Supabase에서 꺼져 있으면 버튼이 안 보인다.
export const LOGIN_PROVIDERS = [
  { id: "kakao", label: "카카오 로그인" },
  { id: "google", label: "Google 계정으로 로그인" },
  { id: "apple", label: "Apple로 로그인" },
] as const

export type LoginProvider = (typeof LOGIN_PROVIDERS)[number]["id"]

const IDS: readonly string[] = LOGIN_PROVIDERS.map((p) => p.id)

export function isLoginProvider(v: unknown): v is LoginProvider {
  return typeof v === "string" && IDS.includes(v)
}

/**
 * 데모 사이트 전용 체험 로그인 (Supabase 익명 로그인). 서버 환경 변수 `DEMO_LOGIN=1`일 때만 켜진다.
 * Supabase 대시보드에서 익명 로그인도 켜야 한다. 누구나 계정을 만들 수 있으니 정식으로 열기 전에 끈다.
 */
export function demoLoginEnabled(env: Record<string, string | undefined> = process.env) {
  return env.DEMO_LOGIN === "1"
}

/**
 * Supabase `/auth/v1/settings` 응답에서 켜진 로그인 방법만 고른다.
 * 응답을 못 읽었으면 전부 보여 준다. 꺼진 것을 누르면 로그인 화면에 오류 문구가 나올 뿐이고,
 * 설정 확인이 잠깐 실패했다고 로그인을 아예 막는 것보다 낫다.
 */
export function enabledProviders(settings: unknown): LoginProvider[] {
  const external = (settings as { external?: unknown } | null)?.external
  if (!external || typeof external !== "object") return LOGIN_PROVIDERS.map((p) => p.id)
  const on = external as Record<string, unknown>
  return LOGIN_PROVIDERS.filter((p) => on[p.id] === true).map((p) => p.id)
}
