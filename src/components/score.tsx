import { distributionRows, formatScore, showCountNextToScore } from "@/lib/rating/format"

/**
 * 가게 상세의 큰 점수 (강조색은 점수에만, SPEC §9). 평가가 없으면 "아직 평가 없음".
 * 밤 테마에서는 버스 행선지 LED처럼 살짝 번진다. 낮에는 번짐이 얼룩처럼 보여서 뺀다.
 */
export function ScoreValue({ score, reviewCount }: { score: number | string | null; reviewCount: number }) {
  const text = formatScore(score)
  if (text === null || reviewCount === 0) {
    return <span className="text-sm text-muted-foreground">아직 평가 없음</span>
  }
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

/**
 * 목록 행의 점수 칸. 폭을 고정하고 오른쪽에 맞춰서, 줄마다 점수가 행선지 판의 시간 칸처럼 한 세로줄에 선다.
 * 위는 점수, 아래는 평가 수(적을 때만, SPEC §9). 평가가 없으면 작은 글씨 하나만 둬서 긴 목록이 시끄럽지 않게.
 */
export function ScoreCell({ score, reviewCount }: { score: number | string | null; reviewCount: number }) {
  const text = formatScore(score)
  const rated = text !== null && reviewCount > 0
  return (
    <span className="flex w-[4.5rem] shrink-0 flex-col items-end text-right leading-snug">
      {rated ? (
        <>
          <span className="text-lg font-bold text-score tabular-nums dark:[text-shadow:0_0_12px_color-mix(in_oklab,var(--score)_35%,transparent)]">
            <span className="sr-only">맛 점수 </span>
            {text}
          </span>
          {showCountNextToScore(reviewCount) ? (
            <span className="text-[13px] text-muted-foreground tabular-nums">평가 {reviewCount}개</span>
          ) : null}
        </>
      ) : (
        <span className="text-[13px] text-muted-foreground">
          <span className="sr-only">아직 </span>평가 없음
        </span>
      )}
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
