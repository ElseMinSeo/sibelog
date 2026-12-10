import type { Metadata } from "next"
import { redirect } from "next/navigation"
import { getUserId } from "@/lib/auth"
import { Button } from "@/components/ui/button"
import { demoLoginEnabled, enabledProviders, type LoginProvider } from "@/lib/auth-providers"
import { safeNextPath } from "@/lib/url"
import { signIn, signInDemo } from "./actions"
import { ProviderButton } from "./provider-button"

export const metadata: Metadata = { title: "로그인", robots: { index: false } }

const ERRORS: Record<string, string> = {
  start: "로그인을 시작하지 못했어요. 잠시 뒤 다시 눌러 주세요.",
  callback: "로그인을 마치지 못했어요. 다시 한 번 눌러 주세요.",
  demo: "체험 계정을 만들지 못했어요. 잠시 뒤 다시 눌러 주세요.",
}

/** Supabase 설정에서 켜진 로그인 방법. 꺼진 것은 버튼을 보이지 않는다. */
async function loadProviders(): Promise<LoginProvider[]> {
  try {
    const res = await fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/auth/v1/settings`, {
      headers: { apikey: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY! },
      next: { revalidate: 300 },
    })
    return enabledProviders(res.ok ? await res.json() : null)
  } catch {
    return enabledProviders(null)
  }
}

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const sp = await searchParams
  const next = safeNextPath(typeof sp.next === "string" ? sp.next : "/")
  if (await getUserId()) redirect(next)
  const error = typeof sp.error === "string" ? ERRORS[sp.error] : undefined
  const providers = await loadProviders()
  const demo = demoLoginEnabled()
  const forReview = next.endsWith("/review")

  return (
    <div className="mx-auto max-w-sm px-4 pt-12 pb-16">
      <h1 className="text-2xl font-bold tracking-tight">로그인</h1>
      <p className="mt-2 text-[15px] text-muted-foreground">
        {forReview ? "평가를 남기려면 로그인이 필요합니다. 로그인하면 보던 가게의 평가 화면으로 돌아갑니다." : "평가와 가게 등록은 로그인한 뒤에 할 수 있습니다."}
      </p>

      {error ? (
        <p role="alert" className="mt-6 rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">
          {error}
        </p>
      ) : null}

      {demo ? (
        <form action={signInDemo} className="mt-8">
          <input type="hidden" name="next" value={next} />
          <Button type="submit" size="cta" className="w-full">
            체험 계정으로 로그인
          </Button>
          <p className="mt-2 text-sm text-muted-foreground">
            데모 사이트 전용입니다. 체험 계정은 이 브라우저에만 남아서, 로그아웃하거나 쿠키를 지우면 다시 들어갈 수 없어요.
          </p>
        </form>
      ) : null}

      {providers.length > 0 ? (
        <form action={signIn} className={demo ? "mt-6 space-y-3" : "mt-8 space-y-3"}>
          <input type="hidden" name="next" value={next} />
          {providers.map((p) => (
            <ProviderButton key={p} provider={p} />
          ))}
        </form>
      ) : demo ? null : (
        <p className="mt-8 rounded-lg border px-4 py-3 text-sm">
          로그인이 아직 설정되지 않았습니다. 운영자는 README의 &lsquo;로그인 켜기&rsquo;를 따라 키를 넣어 주세요.
        </p>
      )}

      <ul className="mt-6 space-y-1 text-sm text-muted-foreground">
        <li>카카오·구글·애플 계정의 이름과 이메일은 화면에 나오지 않습니다. 평가에는 &lsquo;평가자-xxxxxx&rsquo; 닉네임만 보입니다.</li>
        <li>처음 로그인한 방법으로 계속 로그인해 주세요. 다른 방법으로 들어오면 다른 계정이 될 수 있습니다.</li>
      </ul>
    </div>
  )
}
