import type { Metadata } from "next"
import Link from "next/link"
import { getI18n } from "@/lib/i18n/server"

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n()
  return { title: t("찾는 페이지가 없습니다") }
}

export default async function NotFound() {
  const { t } = await getI18n()
  return (
    <div className="mx-auto max-w-2xl px-4 py-16 text-center">
      <h1 className="text-xl font-bold">{t("찾는 페이지가 없습니다")}</h1>
      <p className="mt-2 text-[15px] text-muted-foreground">{t("주소가 바뀌었거나 내려간 가게일 수 있어요.")}</p>
      <Link
        href="/"
        className="mt-6 inline-flex h-11 items-center keycap rounded-lg bg-primary px-4 text-[15px] font-medium text-primary-foreground hover:bg-primary/90 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
      >
        {t("홈에서 가게 찾기")}
      </Link>
    </div>
  )
}
