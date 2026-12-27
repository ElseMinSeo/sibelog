import { englishPlace } from "./names"
import { latinSearchPattern } from "./search-latin"

// 한국어가 아닌 화면의 검색. DB에는 한국어 이름·주소·분류만 있어, 화면에 보인 영어 이름으로 찾아도 되게 검색어를 한국어로 되돌린다.

type Categories = { id: number; name: string }[]
type Tx = (text: string) => string

/** 크고 작은 글자와 악센트를 가리지 않고 견준다 (Cafés = cafes) */
const fold = (s: string) => s.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase()

/** 정규식이 너무 길면 요청 주소(URL)가 길어진다. 낱말들이 나눠 쓰는 길이. */
const PATTERN_LENGTH = 300

/** 분류 이름을 통째로 쳤으면 한국어 분류 이름으로, 동네 이름(Mapo-gu Mangwon-dong)은 한국어 동네로. 나머지는 그대로. */
export function koreanQuery(query: string, { categories, places, tx }: { categories: Categories; places: string[]; tx: Tx }): string {
  const whole = fold(query.trim())
  const category = categories.find((c) => fold(tx(c.name)) === whole)
  if (category) return category.name
  let out = query.replace(/['’]/g, "")
  const phrases = [...new Set(places)].map((ko) => [englishPlace(ko), ko] as const).sort((a, b) => b[0].length - a[0].length)
  for (const [en, ko] of phrases) {
    out = out.replace(new RegExp(`(?<![\\p{L}\\p{N}-])${en.replace(/[^\p{L}\p{N}\s-]/gu, "\\$&")}(?![\\p{L}\\p{N}-])`, "giu"), ko)
  }
  return out
}

/** 낱말 하나를 옮긴 분류 이름에서 찾는다: "noodles" → 냉면·국수. 로마자는 세 글자부터, 낱말 앞부분으로. */
export function categoriesNamed(word: string, categories: Categories, tx: Tx): number[] {
  const w = fold(word)
  const latin = /^[a-z]/.test(w)
  if (latin && w.length < 3) return []
  return categories
    .filter((c) => {
      const name = fold(tx(c.name))
      return latin ? name.split(/[^\p{L}\p{N}]+/u).some((part) => part.startsWith(w)) : name.includes(w)
    })
    .map((c) => c.id)
}

/** 로마자 낱말로 이름·주소의 한글을 찾는 PostgREST 조건. 무늬에는 한글과 [ ] | - 만 있어 따옴표 안에서 안전하다. */
export function latinFilters(word: string, wordCount: number): string[] {
  const pattern = latinSearchPattern(word, Math.floor(PATTERN_LENGTH / wordCount))
  return pattern ? [`name.match."${pattern}"`, `address.match."${pattern}"`] : []
}
