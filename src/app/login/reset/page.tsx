import type { Metadata } from "next"
import Link from "next/link"
import { redirect } from "next/navigation"
import { getUserId } from "@/lib/auth"
import { safeNextPath } from "@/lib/url"
import { EmailCodeForm } from "../email-forms"

export const metadata: Metadata = { title: "비밀번호 찾기", robots: { index: false } }

export default async function ResetPage({ searchParams }: PageProps<"/login/reset">) {
  const sp = await searchParams
  const next = safeNextPath(typeof sp.next === "string" ? sp.next : "/")
  if (await getUserId()) redirect(next)
  return (
    <div className="mx-auto max-w-sm px-4 pt-12 pb-16">
      <h1 className="text-2xl font-bold tracking-tight">비밀번호 찾기</h1>
      <p className="mt-2 mb-8 text-[15px] text-muted-foreground">가입한 이메일로 번호를 보내 드려요. 번호를 확인하면 새 비밀번호를 정할 수 있어요.</p>
      <EmailCodeForm mode="reset" next={next} />
      <p className="mt-6 border-t pt-4 text-[15px]">
        <Link href={`/login?next=${encodeURIComponent(next)}`} className="font-medium underline underline-offset-4">
          로그인으로 돌아가기
        </Link>
      </p>
    </div>
  )
}
