import type { Metadata } from "next"
import { getI18n } from "@/lib/i18n/server"
import { safeNextPath } from "@/lib/url"
import { LinkPasswordForm } from "../../login/email-forms"

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n()
  return { title: t("비밀번호 정하기"), robots: { index: false } }
}

// 가입·비밀번호 찾기 메일에 번호 대신 링크가 왔을 때 도착하는 화면 (login/email-actions.ts의 sendCode가 이 주소를 넣는다)
export default async function MailLinkPage({ searchParams }: PageProps<"/auth/link">) {
  const sp = await searchParams
  const { t } = await getI18n()
  return (
    <div className="mx-auto max-w-sm px-4 pt-12 pb-16">
      <h1 className="mb-8 text-2xl font-bold tracking-tight">{t("비밀번호 정하기")}</h1>
      <LinkPasswordForm next={safeNextPath(typeof sp.next === "string" ? sp.next : "/")} />
    </div>
  )
}
