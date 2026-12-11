import { distributionRows, formatScore, showCountNextToScore } from "@/lib/rating/format"

/**
 * 가게 점수 (강조색은 점수에만, SPEC §9). 평가가 없으면 "아직 평가 없음".
 * 큰 점수는 밤 테마에서 버스 행선지 LED처럼 살짝 번진다. 낮에는 번짐이 얼룩처럼 보여서 뺀다.
 */
export function ScoreValue({
  score,
  reviewCount,
  size = "sm",
}: {
  score: number | string | null
  reviewCount: number
  size?: "sm" | "lg"
}) {
  const text = formatScore(score)
  if (text === null || reviewCount === 0) {
    return <span className="text-sm text-muted-foreground">아직 평가 없음</span>
  }
  if (size === "lg") {
    return (
      <div>
        <p className="text-[40px] leading-none font-bold tracking-tight text-score tabular-nums dark:[text-shadow:0_0_24px_color-mix(in_oklab,var(--score)_45%,transparent)]">
          <span className="sr-only">맛 점수 </span>
          {text}
        </p>
        <p className="mt-1.5 text-sm text-muted-foreground">유효한 평가 {reviewCount}개</p>
      </div>
    )
  }
  return (
    <span className="inline-flex items-baseline gap-1.5 whitespace-nowrap">
      <span className="text-lg font-bold text-score tabular-nums dark:[text-shadow:0_0_12px_color-mix(in_oklab,var(--score)_35%,transparent)]">
        <span className="sr-only">맛 점수 </span>
        {text}
      </span>
      {showCountNextToScore(reviewCount) ? (
        <span className="text-[13px] text-muted-foreground">평가 {reviewCount}개</span>
      ) : null}
    </span>
  )
}

/** 분포 막대 6줄. 모든 막대는 같은 색 (0점 빨강/5점 초록 금지, SPEC §9). */
export function DistributionBars({ dist, label = "점수 분포" }: { dist: readonly number[]; label?: string }) {
  const rows = distributionRows(dist)
  return (
    <ul aria-label={label} className="flex flex-col gap-2">
      {rows.map((r) => (
        <li key={r.score} className="flex items-center gap-2.5 text-[13px] text-muted-foreground">
          <span className="w-7 shrink-0 text-right tabular-nums" aria-hidden>
            {r.score}점
          </span>
          <span className="h-2.5 flex-1 overflow-hidden rounded-full bg-track" aria-hidden>
            <span className="block h-full rounded-full bg-score" style={{ width: `${r.percent}%` }} />
          </span>
          <span className="w-8 shrink-0 text-right tabular-nums" aria-hidden>
            {r.count}
          </span>
          <span className="sr-only">
            {r.score}점 {r.count}개 ({r.percent}%)
          </span>
        </li>
      ))}
    </ul>
  )
}
