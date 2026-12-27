import type { Metadata } from "next"
import Link from "next/link"
import { redirect } from "next/navigation"
import { getUserId } from "@/lib/auth"
import { getI18n } from "@/lib/i18n/server"
import { safeNextPath } from "@/lib/url"
import { EmailCodeForm } from "../login/email-forms"

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n()
  return { title: t("회원가입"), robots: { index: false } }
}

export default async function SignUpPage({ searchParams }: PageProps<"/signup">) {
  const sp = await searchParams
  const next = safeNextPath(typeof sp.next === "string" ? sp.next : "/")
  if (await getUserId()) redirect(next)
  const { t } = await getI18n()
  return (
    <div className="mx-auto max-w-sm px-4 pt-12 pb-16">
      <h1 className="text-2xl font-bold tracking-tight">{t("회원가입")}</h1>
      <p className="mt-2 mb-8 text-[15px] text-muted-foreground">
        {t("이메일은 로그인에만 쓰고 화면에 나오지 않습니다. 평가에는 ‘평가자-xxxxxx’ 닉네임만 보입니다.")}
      </p>
      <EmailCodeForm mode="signup" next={next} />
      <p className="mt-6 border-t pt-4 text-[15px]">
        {t("이미 가입했나요?")}{" "}
        <Link href={`/login?next=${encodeURIComponent(next)}`} className="font-medium underline underline-offset-4">
          {t("로그인하기")}
        </Link>
      </p>
    </div>
  )
}
