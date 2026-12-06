import { LOW_COUNT_THRESHOLD, PRICE_BANDS, SCORE_LABELS } from "@/config/rating"

type Num = number | string | null | undefined

function toNumber(v: Num): number | null {
  if (v === null || v === undefined || v === "") return null
  const n = typeof v === "number" ? v : Number(v)
  return Number.isFinite(n) ? n : null
}

/** 가게 점수: 소수 둘째 자리까지. 유효 리뷰가 없으면 null ("아직 평가 없음"). */
export function formatScore(v: Num): string | null {
  const n = toNumber(v)
  return n === null ? null : n.toFixed(2)
}

export function formatPercent(v: Num): string | null {
  const n = toNumber(v)
  return n === null ? null : `${Math.round(n * 100)}%`
}

export function scoreLabel(score: number): string {
  return SCORE_LABELS[score] ?? ""
}

export function priceBandLabel(band: number | null): string {
  return PRICE_BANDS.find((b) => b.value === band)?.label ?? ""
}

export function showCountNextToScore(reviewCount: number): boolean {
  return reviewCount < LOW_COUNT_THRESHOLD
}

/** 분포 막대 6줄. 위에서부터 5점 → 0점. 막대 길이는 전체 평가 대비 %. */
export function distributionRows(dist: readonly number[]) {
  const total = dist.reduce((a, b) => a + b, 0)
  return [5, 4, 3, 2, 1, 0].map((score) => {
    const count = dist[score] ?? 0
    return { score, count, percent: total === 0 ? 0 : Math.round((count / total) * 100) }
  })
}

export function formatDate(iso: string): string {
  return new Intl.DateTimeFormat("ko-KR", { year: "numeric", month: "long", day: "numeric", timeZone: "Asia/Seoul" }).format(
    new Date(iso),
  )
}
