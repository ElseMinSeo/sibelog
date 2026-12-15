/** 주소의 "더 보기" 횟수(?reviews=2, ?page=3). 1부터, 이상한 값은 1, 너무 크면 max (한 화면에 너무 많이 그리지 않게). */
export function pagesParam(value: unknown, max: number): number {
  if (typeof value !== "string" || !/^\d+$/.test(value)) return 1
  return Math.min(Math.max(Number(value), 1), max)
}
