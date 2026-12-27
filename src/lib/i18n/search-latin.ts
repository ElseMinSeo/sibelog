import { ENGLISH_WORDS, PLACES } from "./name-words"
import { jamo, junction } from "./romanize"

// 로마자로 적은 검색어를 한글 이름·주소에서 찾는다 (DB에는 한글만 있다): "gubok" → 구복, "Mangwon-dong" → 망원동, "chicken" → 치킨.
// 로마자 하나가 여러 한글로 읽힐 수 있어 (gubok = 구복, 국옥) 가능한 표기를 정규식 하나로 묶는다.

const { INITIAL, VOWEL, FINAL, SILENT } = jamo
// 드문 겹받침은 뺀다 (정규식만 길어진다)
const FINALS = [0, 1, 2, 4, 7, 8, 9, 10, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26]

type Seam = { finals: number[]; initials: number[] }

/** 모음과 모음 사이 자음 글자 → 앞 글자 받침과 뒤 글자 첫소리로 나누는 방법. 이어 읽는 쪽(국옥)은 드물어 뒤에 둔다. */
const SEAMS = new Map<string, Seam[]>()
for (let initial = 0; initial < INITIAL.length; initial += 1) {
  const byText = new Map<string, number[]>()
  for (const final of FINALS) {
    const text = junction(final, initial)
    byText.set(text, [...(byText.get(text) ?? []), final])
  }
  for (const [text, finals] of byText) {
    const seams = SEAMS.get(text) ?? []
    const twin = seams.find((s) => s.finals.join() === finals.join() && !s.initials.includes(SILENT) && initial !== SILENT)
    if (twin) twin.initials.push(initial)
    else seams.push({ finals, initials: [initial] })
    SEAMS.set(text, seams)
  }
}
for (const seams of SEAMS.values()) seams.sort((a, b) => Number(a.initials.includes(SILENT)) - Number(b.initials.includes(SILENT)))

/** 낱말 첫소리. kimbap·pusan처럼 옛 표기로 적는 사람도 찾게 거센소리에는 예사소리를 더한다. */
const LOOSE: Record<string, string> = { k: "g", t: "d", p: "b", ch: "j", l: "r" }
const starts = (text: string) => INITIAL.flatMap((c, i) => (c === text || (LOOSE[text] !== undefined && c === LOOSE[text]) ? [i] : []))

/** 모음 글자를 모음으로 나누는 방법. 적게 나눈 것이 앞 (ae = 애, 아에) */
function vowels(text: string): number[][] {
  if (text === "") return [[]]
  const out = VOWEL.flatMap((v, i) => (text.startsWith(v) ? vowels(text.slice(v.length)).map((rest) => [i, ...rest]) : []))
  return out.sort((a, b) => a.length - b.length).slice(0, 3)
}

const ANY_FINAL = "any"
type Syllable = { initials: number[]; vowel: number; finals: number[] | typeof ANY_FINAL }

const syllable = ({ initials, vowel, finals }: Syllable) => {
  const at = (i: number, f: number) => String.fromCharCode(0xac00 + (i * 21 + vowel) * 28 + f)
  const chars = initials.map((i) => (finals === ANY_FINAL ? `${at(i, 0)}-${at(i, 27)}` : finals.map((f) => at(i, f)).join(""))).join("")
  return chars.length === 1 ? chars : `[${chars}]`
}

/** 로마자 낱말을 한글 정규식으로. 한글로 읽을 수 없으면 null. maxLength: 주소(URL)가 너무 길어지지 않게 자르는 길이. */
export function hangulPattern(word: string, maxLength = 300): string | null {
  const runs = word.toLowerCase().replace(/[^a-z]/g, "").match(/[aeiouyw]+|[^aeiouyw]+/g)
  if (!runs) return null
  const lead = /[aeiouyw]/.test(runs[0]) ? "" : runs.shift()!
  const initials = starts(lead)
  if (!initials.length || !runs.length) return null

  // open = 받침이 아직 정해지지 않은 마지막 글자까지의 후보들
  let open: Syllable[][] = [[]]
  let nextInitials = [initials]
  for (let i = 0; i < runs.length; i += 2) {
    const tail = runs[i + 1] // 모음 뒤 자음 (없으면 낱말 끝)
    const last = i + 2 >= runs.length
    const seams: Seam[] = tail === undefined ? [] : last ? [] : (SEAMS.get(tail) ?? [])
    if (tail !== undefined && !last && !seams.length) return null
    const grown: Syllable[][] = []
    const grownInitials: number[][] = []
    open.forEach((before, k) => {
      for (const vs of vowels(runs[i])) {
        // 모음이 이어지면 사이에 받침도 첫소리도 없다
        const chain = vs.map((vowel, n): Syllable => ({ initials: n === 0 ? nextInitials[k] : [SILENT], vowel, finals: [0] }))
        const ends: Seam[] = last
          ? [{ finals: tail === undefined ? [] : FINALS.filter((f) => FINAL[f][1] === tail), initials: [] }]
          : seams
        for (const seam of ends) {
          const end = chain.at(-1)!
          // 모음으로 끝난 검색어는 치다 만 것일 수 있어 어떤 받침이든 받는다 (gubo → 구보, 구복)
          const finals = last && tail === undefined ? ANY_FINAL : seam.finals
          if (finals !== ANY_FINAL && !finals.length) continue
          grown.push([...before, ...chain.slice(0, -1), { ...end, finals }])
          grownInitials.push(seam.initials)
        }
      }
    })
    open = grown.slice(0, 48)
    nextInitials = grownInitials.slice(0, 48)
  }
  let out = ""
  for (const option of open) {
    const text = option.map(syllable).join("")
    if (out && out.length + text.length > maxLength) break
    out += (out ? "|" : "") + text
  }
  return out || null
}

/** 영어 낱말 → 이름에 쓰인 한글 낱말들 (치킨, 카페…). 낱말 표를 거꾸로 찾는다. */
const BY_ENGLISH = new Map<string, Set<string>>()
const addWord = (en: string, ko: string) => {
  for (const w of en.toLowerCase().split(/[\s-]+/)) {
    const key = w.replace(/[^a-z]/g, "")
    if (key.length >= 2) BY_ENGLISH.set(key, (BY_ENGLISH.get(key) ?? new Set()).add(ko))
  }
}
for (const [ko, en] of [...Object.entries(ENGLISH_WORDS), ...Object.entries(PLACES)]) if (en) addWord(en, ko)
addWord("branch", "점")
addWord("main", "본점")
addWord("station", "역")

/** 앞부분만 쳐도 찾는다 (세 글자부터) */
export function koreanWords(word: string): string[] {
  const key = word.toLowerCase().replace(/[^a-z]/g, "")
  if (key.length < 2) return []
  const exact = BY_ENGLISH.get(key)
  if (exact) return [...exact].slice(0, 8)
  if (key.length < 3) return []
  return [...new Set([...BY_ENGLISH].filter(([en]) => en.startsWith(key)).flatMap(([, ko]) => [...ko]))].slice(0, 8)
}

/** 검색어 한 낱말 → 이름·주소에서 찾을 정규식 (로마자가 아니면 null) */
export function latinSearchPattern(word: string, maxLength: number): string | null {
  if (!/^[A-Za-z][A-Za-z-]+$/.test(word)) return null
  const parts = [...koreanWords(word), hangulPattern(word, maxLength)].filter(Boolean)
  return parts.length ? parts.join("|") : null
}
