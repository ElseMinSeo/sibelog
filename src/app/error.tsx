"use client"

import { Button } from "@/components/ui/button"
import { useI18n } from "@/lib/i18n/client"

export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const { t } = useI18n()
  return (
    <div className="mx-auto max-w-2xl px-4 py-16 text-center">
      <h1 className="text-xl font-bold">{t("화면을 불러오지 못했습니다")}</h1>
      <p className="mt-2 text-[15px] text-muted-foreground">{t("잠시 뒤 다시 시도해 주세요. 계속되면 운영자에게 알려 주세요.")}</p>
      <Button size="touch" className="mt-6" onClick={() => reset()}>
        {t("다시 불러오기")}
      </Button>
    </div>
  )
}
