import { readFileSync } from "node:fs"
import { isValidElement, type ReactElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it, vi } from "vitest"
import { parseLocale } from "@/config/locale"
import { createI18n } from "@/lib/i18n/core"
import { MESSAGES } from "@/lib/i18n/messages"
import { englishName, englishPlace } from "@/lib/i18n/names"
import { categoriesNamed, koreanQuery, latinFilters } from "@/lib/i18n/query"

vi.mock("server-only", () => ({}))
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }) }))
const { dictFor, i18nFor } = await import("@/lib/i18n/server")

const rows = Object.entries(MESSAGES) as [string, readonly [string, string, string, string]][]
const slots = (text: string) => [...new Set([...text.matchAll(/\{(\w+)/g)].map((m) => m[1]))].sort()

describe("번역표", () => {
  it("줄마다 네 언어가 모두 있고, 값 자리가 원문과 같다", () => {
    for (const [ko, row] of rows) {
      expect(row, ko).toHaveLength(4)
      for (const text of row) {
        expect(text.trim(), ko).not.toBe("")
        expect(slots(text), `${ko} → ${text}`).toEqual(slots(ko))
      }
    }
  })

  // 한국어로 적어야 하는 것만 한글을 남긴다: 가게 등록 칸의 예시, 공공데이터 이름, 쓸 수 없는 닉네임
  const KEEPS_KOREAN = /예: |서울 마포구|열린데이터광장|^'평가자'로/
  it("옮긴 문장에 한글이 남아 있지 않다", () => {
    const left = rows.filter(([ko, row]) => !KEEPS_KOREAN.test(ko) && row.some((text) => /[가-힣]/.test(text)))
    expect(left.map(([ko]) => ko)).toEqual([])
  })

  it("DB에 넣은 음식 분류와 태그가 모두 번역돼 있다", () => {
    const sql = readFileSync("supabase/migrations/20261206000003_reference_data.sql", "utf8")
    const labels = [...sql.matchAll(/'([^'\n]*[가-힣][^'\n]*)'/g)].map((m) => m[1])
    expect(labels.length).toBeGreaterThan(30)
    expect(labels.filter((l) => !Object.hasOwn(MESSAGES, l))).toEqual([])
  })
})

describe("문장 만들기", () => {
  const en = i18nFor("en")
  const fr = i18nFor("fr")
  const ko = i18nFor("ko")

  it("한국어는 원문 그대로, 쓰임새 표시(##)는 보이지 않는다", () => {
    expect(ko.t("평가 {n}개", { n: 1234 })).toBe("평가 1,234개")
    expect(ko.t("가게 등록##tab")).toBe("가게 등록")
    expect(ko.name("구복만두")).toBe("구복만두")
    expect(ko.place("망원동")).toBe("망원동")
  })

  it("하나일 때와 여럿일 때 낱말이 다르다", () => {
    expect(en.t("평가 {n}개", { n: 1 })).toMatch(/1 review$/)
    expect(en.t("평가 {n}개", { n: 2 })).toMatch(/2 reviews$/)
    expect(fr.t("평가 {n}개", { n: 0 })).toMatch(/0 avis$/)
  })

  it("프랑스어만 소수점이 쉼표다", () => {
    expect(fr.dec("3.42")).toBe("3,42")
    expect(en.dec("3.42")).toBe("3.42")
  })

  it("rich는 정한 값만 꾸미고 나머지는 글자로 둔다", () => {
    const node = en.rich("평가 {n}개", { n: 3 }, { n: (n) => <b>{n}</b> }) as ReactElement
    expect(isValidElement(node)).toBe(true)
    expect(renderToStaticMarkup(node)).toMatch(/<b>3<\/b> reviews/)
  })

  it("값에 든 중괄호는 다시 풀지 않는다", () => {
    expect(en.t("‘{q}’에 맞는 가게가 없습니다", { q: "{n}" })).toContain("{n}")
  })

  it("자동 닉네임은 앞말만 바꾸고, 고른 닉네임은 그대로 둔다", () => {
    expect(en.nick("평가자-a1b2c3")).toMatch(/^[A-Z][a-z]+-a1b2c3$/)
    expect(en.nick("연희동만두")).toBe("연희동만두")
  })

  it("날짜는 한국 시간으로", () => {
    expect(createI18n("en", dictFor("en")).date("2026-12-26T16:00:00Z")).toBe("December 27, 2026")
  })

  it("모르는 언어 쿠키는 한국어로", () => {
    expect(parseLocale("de")).toBe("ko")
    expect(parseLocale("toString")).toBe("ko")
    expect(parseLocale(undefined)).toBe("ko")
    expect(parseLocale("fr")).toBe("fr")
  })
})

describe("가게·동네 이름을 영어로", () => {
  it.each([
    ["구복만두 마포직영점", "Gubok Mandu Mapo Branch"],
    ["BHC 치킨", "BHC Chicken"],
    ["KFC", "KFC"],
  ])("%s", (ko, en) => expect(englishName(ko)).toBe(en))

  it.each([
    ["마포구", "Mapo-gu"],
    ["망원동", "Mangwon-dong"],
    ["성수동1가", "Seongsu-dong 1-ga"],
    ["독립문", "Dongnimmun"],
  ])("%s", (ko, en) => expect(englishPlace(ko)).toBe(en))

  it("어떤 이름도 한글이 남지 않는다", () => {
    for (const name of ["홍대앞 떡볶이 2호점", "신라면옥(본점)", "앤", "점", "좋다!", "카페 북 & 더", "역전할머니맥주1982 합정점"]) {
      expect(englishName(name)).not.toMatch(/[가-힣]/)
      expect(englishName(name).trim()).not.toBe("")
    }
  })
})

describe("다른 언어 화면의 검색", () => {
  const categories = ["한식", "카페·디저트", "냉면·국수", "치킨"].map((name, i) => ({ id: i + 1, name }))
  const places = ["마포구", "망원동", "합정동"]
  const search = (query: string, locale: "en" | "ja" | "fr" = "en") => koreanQuery(query, { categories, places, tx: i18nFor(locale).tx })

  it("화면에 보인 동네와 분류 이름은 한국어로 되돌린다", () => {
    expect(search("Mapo-gu Mangwon-dong")).toBe("마포구 망원동")
    expect(search("mangwon-dong chicken")).toBe("망원동 chicken")
    for (const c of categories) {
      for (const locale of ["en", "ja", "fr"] as const) expect(search(i18nFor(locale).tx(c.name), locale)).toBe(c.name)
    }
    expect(search("cafes et desserts", "fr")).toBe("카페·디저트") // 악센트 없이 쳐도
  })

  it("한국어로 친 검색어와 낱말 일부는 건드리지 않는다", () => {
    expect(search("구복만두")).toBe("구복만두")
    expect(search("Mangwon-dongs")).toBe("Mangwon-dongs")
  })

  it("분류는 옮긴 이름의 낱말 앞부분으로 찾는다", () => {
    const { tx } = i18nFor("en")
    expect(categoriesNamed("noodle", categories, tx)).toEqual([3])
    expect(categoriesNamed("no", categories, tx)).toEqual([])
    expect(categoriesNamed("カフェ", categories, i18nFor("ja").tx)).toEqual([2])
  })

  it.each([
    ["gubok", "구복만두"],
    ["Mandu", "구복만두"],
    ["kimbap", "바른김밥"],
    ["tteokbokki", "홍대떡볶이"],
    ["Mangwon", "망원시장"],
    ["Jongno", "종로"],
  ])("로마자 %s로 %s를 찾는다", (word, name) => {
    const [filter] = latinFilters(word, 1)
    const pattern = /^name\.match\."([^"\\]+)"$/.exec(filter)![1]
    expect(name).toMatch(new RegExp(pattern))
  })

  it("한글로 읽을 수 없거나 로마자가 아니면 조건을 더하지 않고, 네 낱말이어도 길이가 정해 둔 만큼을 넘지 않는다", () => {
    expect(latinFilters("xyz", 1)).toEqual([])
    expect(latinFilters('a"b', 1)).toEqual([])
    expect(latinFilters("만두", 1)).toEqual([])
    for (const w of ["saeugeonggangi", "gyeongganghaejangguk", "chicken", "branch"]) expect(latinFilters(w, 4)[0]?.length ?? 0).toBeLessThan(140)
  })
})
