import type { Theme } from "@/config/theme"

// 밤·낮 테마별 분류 노출 (사용자 요청 2026-12-16). 값은 categories.day_exposure·night_exposure (운영자 화면에서 고친다).
// 홈 추천 목록에서 분류마다 들어가는 몫과 "종류로 찾기" 순서를 정한다. 검색 결과에는 닿지 않는다.

/** 단계 이름. 0 빼기(추천 목록에서 뺀다), 1 적게, 2 보통, 3 많이. */
export const EXPOSURE_LABELS = ["빼기", "적게", "보통", "많이"] as const
export type Exposure = 0 | 1 | 2 | 3

/** 단계마다 몫의 무게. 한 단계 오를 때마다 세 배라서 "많이" 하나가 "적게" 여럿보다 큰 몫을 가진다. */
const WEIGHT = [0, 1, 3, 9] as const

export function isExposure(value: unknown): value is Exposure {
  return value === 0 || value === 1 || value === 2 || value === 3
}

export function exposureOf(category: { day_exposure: number; night_exposure: number }, theme: Theme): Exposure {
  const v = theme === "day" ? category.day_exposure : category.night_exposure
  return isExposure(v) ? v : 2
}

/**
 * n자리를 단계의 무게에 비례해 나눈다. 내림한 뒤 남은 자리는 나머지가 큰 쪽부터 (같으면 앞쪽부터).
 * 예: [많이, 보통, 적게]에 10자리 → [7, 2, 1].
 */
export function exposureQuotas(levels: readonly Exposure[], n: number): number[] {
  const total = levels.reduce<number>((sum, l) => sum + WEIGHT[l], 0)
  if (total === 0 || n <= 0) return levels.map(() => 0)
  const exact = levels.map((l) => (n * WEIGHT[l]) / total)
  const quotas = exact.map(Math.floor)
  let left = n - quotas.reduce((a, b) => a + b, 0)
  const order = exact.map((x, i) => ({ i, rest: x - Math.floor(x) })).sort((a, b) => b.rest - a.rest || a.i - b.i)
  for (const { i } of order) {
    if (left <= 0) break
    quotas[i]++
    left--
  }
  return quotas
}

/**
 * 보일 순서로 놓인 후보에서 n곳을 고른다. 분류마다 몫(exposureQuotas)만큼 그 분류의 앞쪽 후보를 넣고,
 * 후보가 모자란 분류의 자리는 남은 후보로 순서대로 채운다. "빼기" 분류는 넣지 않는다. 고른 것은 원래 순서 그대로.
 * 몫은 후보가 있는 분류끼리만 나눈다 (가게가 없는 분류 때문에 자리가 비지 않게).
 */
export function pickByExposure<T>(items: readonly T[], groupOf: (item: T) => number, levelOf: (group: number) => Exposure, n: number): T[] {
  const groups = new Map<number, number[]>() // 분류 → 후보 위치 (먼저 나온 분류가 앞)
  items.forEach((item, i) => {
    const g = groupOf(item)
    if (levelOf(g) === 0) return
    const list = groups.get(g)
    if (list) list.push(i)
    else groups.set(g, [i])
  })
  const keys = [...groups.keys()]
  const quotas = exposureQuotas(
    keys.map((g) => levelOf(g)),
    n,
  )
  const chosen = new Set(keys.flatMap((g, k) => groups.get(g)!.slice(0, quotas[k])))
  for (const i of [...groups.values()].flat().sort((a, b) => a - b)) {
    if (chosen.size >= n) break
    chosen.add(i)
  }
  return items.filter((_, i) => chosen.has(i))
}
