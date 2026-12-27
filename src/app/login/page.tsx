import type { Metadata } from "next"
import { redirect } from "next/navigation"
import { getUserId } from "@/lib/auth"
import { enabledProviders, type LoginProvider } from "@/lib/auth-providers"
import type { Msg } from "@/lib/i18n/core"
import { getI18n } from "@/lib/i18n/server"
import { safeNextPath } from "@/lib/url"
import { signIn } from "./actions"
import { EmailLoginForm } from "./email-forms"
import { LoginForm, ProviderButton } from "./provider-button"

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n()
  return { title: t("로그인"), robots: { index: false } }
}

const ERRORS: Record<string, Msg> = {
  start: "로그인을 시작하지 못했어요. 잠시 뒤 다시 눌러 주세요.",
  callback: "로그인을 마치지 못했어요. 다시 한 번 눌러 주세요.",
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
  const [providers, { t }] = await Promise.all([loadProviders(), getI18n()])
  const forReview = next.endsWith("/review")

  return (
    <div className="mx-auto max-w-sm px-4 pt-12 pb-16">
      <h1 className="text-2xl font-bold tracking-tight">{t("로그인")}</h1>
      <p className="mt-2 text-[15px] text-muted-foreground">
        {t(
          forReview
            ? "평가를 남기려면 로그인이 필요합니다. 로그인하면 보던 가게의 평가 화면으로 돌아갑니다."
            : "평가와 가게 등록은 로그인한 뒤에 할 수 있습니다.",
        )}
      </p>

      {error ? (
        <p role="alert" className="mt-6 rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">
          {t(error)}
        </p>
      ) : null}

      {providers.length > 0 ? (
        // 한 폼에 둔다: 어느 버튼을 눌러도 나머지가 함께 막혀, 두 로그인이 동시에 시작되지 않는다
        <LoginForm action={signIn} className="mt-8 space-y-3 border-b pb-8">
          <input type="hidden" name="next" value={next} />
          {providers.map((p) => (
            <ProviderButton key={p} provider={p} />
          ))}
        </LoginForm>
      ) : null}

      <div className="mt-8">
        <EmailLoginForm next={next} />
      </div>

      <ul className="mt-6 space-y-1 text-sm text-muted-foreground">
        <li>{t("이름과 이메일은 화면에 나오지 않습니다. 평가에는 ‘평가자-xxxxxx’ 닉네임만 보입니다.")}</li>
        <li>{t("처음 로그인한 방법으로 계속 로그인해 주세요. 다른 방법으로 들어오면 다른 계정이 될 수 있습니다.")}</li>
      </ul>
    </div>
  )
}
