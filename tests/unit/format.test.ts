import { describe, expect, it } from "vitest"
import { LOW_COUNT_THRESHOLD, SCORE_LABELS } from "@/config/rating"
import {
  distributionRows,
  formatPercent,
  formatScore,
  priceBandLabel,
  scoreLabel,
  showCountNextToScore,
} from "@/lib/rating/format"

describe("점수 표시", () => {
  it("소수 둘째 자리까지, 점수가 없으면 null", () => {
    expect(formatScore(1.08333)).toBe("1.08")
    expect(formatScore("2.5000")).toBe("2.50")
    expect(formatScore(0)).toBe("0.00")
    expect(formatScore(null)).toBeNull()
  })

  it("점수 문구는 설정 파일의 문구", () => {
    expect(scoreLabel(0)).toBe(SCORE_LABELS[0])
    expect(scoreLabel(3)).toBe("일부러 찾아갈 만하다")
  })

  it("가격대 문구, 모르는 값은 빈 문자열", () => {
    expect(priceBandLabel(2)).toBe("1만원대")
    expect(priceBandLabel(9)).toBe("")
  })

  it(`리뷰가 ${LOW_COUNT_THRESHOLD}건 미만이면 건수를 점수 옆에 같이 보여 준다`, () => {
    expect(showCountNextToScore(LOW_COUNT_THRESHOLD - 1)).toBe(true)
    expect(showCountNextToScore(LOW_COUNT_THRESHOLD)).toBe(false)
  })

  it("비율은 반올림한 %로", () => {
    expect(formatPercent("0.7250")).toBe("73%")
    expect(formatPercent(null)).toBeNull()
  })
})

describe("분포 막대 6줄", () => {
  it("5점부터 0점까지, 막대 길이는 전체 대비 %", () => {
    const rows = distributionRows([1, 2, 1, 0, 0, 0])
    expect(rows.map((r) => r.score)).toEqual([5, 4, 3, 2, 1, 0])
    expect(rows.find((r) => r.score === 1)).toEqual({ score: 1, count: 2, percent: 50 })
    expect(rows.find((r) => r.score === 5)).toEqual({ score: 5, count: 0, percent: 0 })
  })

  it("평가가 없으면 모두 0%", () => {
    expect(distributionRows([0, 0, 0, 0, 0, 0]).every((r) => r.percent === 0)).toBe(true)
  })
})
