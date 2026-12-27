import Link from "next/link"
import { Button } from "@/components/ui/button"
import { getI18n } from "@/lib/i18n/server"

/**
 * 목록 끝의 "더 보기": 주소의 횟수만 하나 올려 서버가 더 길게 그린다. 보던 자리는 그대로 (scroll={false}).
 * 더 볼 것이 없으면 아무것도 그리지 않고, 최대 횟수에 닿았으면 좁히는 방법을 한 줄로 알린다.
 */
export async function MoreLink({
  href,
  shown,
  total,
  step,
  unit,
  atMax,
  narrowHint,
}: {
  href: string
  shown: number
  total: number
  step: number
  unit: "곳" | "개"
  atMax: boolean
  narrowHint: string
}) {
  const left = total - shown
  if (left <= 0) return null
  if (atMax) return <p className="mt-4 text-sm text-muted-foreground">{narrowHint}</p>
  const { t } = await getI18n()
  return (
    <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
      <Button asChild variant="outline" size="touch" className="max-sm:w-full">
        <Link href={href} scroll={false}>
          {t(`{n}${unit} 더 보기` as const, { n: Math.min(step, left) })}
        </Link>
      </Button>
      <span className="text-sm text-muted-foreground tabular-nums">
        {t(`{shown} / {total}${unit}` as const, { shown, total })}
      </span>
    </div>
  )
}
