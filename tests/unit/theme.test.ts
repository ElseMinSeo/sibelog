// @vitest-environment node
import { readFileSync } from "node:fs"
import { resolve } from "node:path"
import { describe, expect, it } from "vitest"
import { parseTheme, THEME_COLOR } from "@/config/theme"

// 테마 색 규칙 (globals.css): 낮 = 밤을 뒤집은 색, 두 테마 모두 대비 기준을 넘는다.

const css = readFileSync(resolve(process.cwd(), "src/app/globals.css"), "utf8")

function tokens(selector: string) {
  const body = css.match(new RegExp(`(?:^|\\n)${selector.replace(".", "\\.")} \\{([^}]*)\\}`))?.[1]
  if (!body) throw new Error(`${selector} 블록이 없음`)
  return Object.fromEntries([...body.matchAll(/--([a-z-]+):\s*(#[0-9a-fA-F]{6});/g)].map((m) => [m[1], m[2].toUpperCase()]))
}
const day = tokens(":root")
const night = tokens(".dark")

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
const invert = (hex: string) => "#" + rgb(hex).map((c) => (255 - c).toString(16).padStart(2, "0").toUpperCase()).join("")
function luminance(hex: string) {
  const [r, g, b] = rgb(hex).map((c) => {
    const s = c / 255
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
function contrast(a: string, b: string) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

// 빨강을 뒤집으면 청록이 되어 오류로 읽히지 않는다
const NOT_INVERTED = ["destructive"]

describe("테마 색", () => {
  it("두 테마가 같은 이름의 색을 모두 가진다", () => {
    expect(Object.keys(night).sort()).toEqual(Object.keys(day).sort())
    expect(Object.keys(night).length).toBeGreaterThan(15)
  })

  it("낮 테마는 밤 테마 색을 뒤집은 값이다 (오류 빨강만 예외)", () => {
    for (const [name, value] of Object.entries(night)) {
      if (NOT_INVERTED.includes(name)) continue
      expect(day[name], name).toBe(invert(value))
    }
  })

  it.each([
    ["foreground", "background"],
    ["foreground", "card"],
    ["muted-foreground", "background"],
    ["muted-foreground", "card"],
    ["muted-foreground", "accent"],
    ["score", "background"],
    ["score", "muted"],
    ["primary-foreground", "primary"],
    ["score-foreground", "score"],
    ["destructive", "background"],
    ["destructive", "card"],
  ])("글자 %s / 바탕 %s: 두 테마 모두 4.5:1 이상", (fg, bg) => {
    expect(contrast(night[fg], night[bg])).toBeGreaterThanOrEqual(4.5)
    expect(contrast(day[fg], day[bg])).toBeGreaterThanOrEqual(4.5)
  })

  it.each([
    ["input", "background"],
    ["input", "card"],
    ["ring", "background"],
    ["score", "track"],
  ])("테두리·막대 %s / %s: 두 테마 모두 3:1 이상", (fg, bg) => {
    expect(contrast(night[fg], night[bg])).toBeGreaterThanOrEqual(3)
    expect(contrast(day[fg], day[bg])).toBeGreaterThanOrEqual(3)
  })

  it("주소창 색은 각 테마의 바탕색", () => {
    expect(THEME_COLOR.night).toBe(night.background)
    expect(THEME_COLOR.day).toBe(day.background)
  })

  it("쿠키가 없거나 모르는 값이면 밤", () => {
    expect(parseTheme(undefined)).toBe("night")
    expect(parseTheme("light")).toBe("night")
    expect(parseTheme("day")).toBe("day")
    expect(parseTheme("night")).toBe("night")
  })
})
