import { BRANCH_WORDS, ENGLISH_WORDS, KOREAN_WORDS, PLACES } from "./name-words"
import { romanize } from "./romanize"

// 한국어가 아닌 화면에 보일 가게·동네 이름 (사용자 요청: 가게 이름은 영어로 통일).
// 가게가 정한 공식 영어 이름이 아니라 자동 표기다: 이름에 영어가 함께 적혀 있으면 그것을, 아니면 낱말 표와 로마자 표기법으로 만든다.

const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

const WORDS = new Map<string, string>([
  ...KOREAN_WORDS.map((w) => [w, capital(romanize(w))] as const),
  ...Object.entries(PLACES).map(([w, en]) => [w, en || capital(romanize(w))] as const),
  ...Object.entries(ENGLISH_WORDS),
])
const LONGEST = Math.max(...[...WORDS.keys()].map((w) => w.length))

type Piece = { ko: string; en: string; known: boolean }

/** 붙여 쓴 한글을 아는 낱말로 나눈다. 모르는 조각이 적고 짧지 않게 나누는 쪽을 고른다. */
function segment(text: string): Piece[] {
  // best[i] = 앞에서 i글자까지 나누는 가장 싼 방법
  const best: { cost: number; pieces: Piece[] }[] = [{ cost: 0, pieces: [] }]
  for (let end = 1; end <= text.length; end += 1) {
    let pick: (typeof best)[number] | null = null
    for (let start = 0; start < end; start += 1) {
      const from = best[start]
      const ko = text.slice(start, end)
      const prev = from.pieces.at(-1)
      const en = ko.length <= LONGEST ? WORDS.get(ko) : undefined
      let cost: number
      let piece: Piece
      if (en !== undefined && (ko.length > 1 || start === 0 || prev?.known)) {
        cost = from.cost + (ko.length > 1 ? 0.4 : 2) // 한 글자 낱말(더, 북)은 우연히 맞기 쉽다
        piece = { ko, en, known: true }
      } else if (ko === "앤" && start >= 2 && end <= text.length - 2) {
        cost = from.cost + 1.5
        piece = { ko, en: "&", known: true }
      } else if (prev && !prev.known) {
        continue // 모르는 조각 둘이 이어지면 한 조각으로 센다
      } else {
        // 낱말 뒤에 한 글자만 남으면 (한우+리) 잘못 나눈 것이기 쉽다
        cost = from.cost + 2 + 0.5 * ko.length + (start > 0 && ko.length === 1 ? 3 : 0)
        piece = { ko, en: capital(romanize(ko)), known: false }
      }
      if (!pick || cost < pick.cost) pick = { cost, pieces: [...from.pieces, piece] }
    }
    best.push(pick!)
  }
  return best[text.length].pieces
}

/** 땅 이름 + 역·동·구: 망원동 Mangwon-dong, 합정역 Hapjeong Station */
function place(text: string): string | null {
  const m = /^(.+?)(역|동|구)?$/.exec(text)
  if (!m || !Object.hasOwn(PLACES, m[1])) return null
  const en = WORDS.get(m[1])!
  return m[2] === undefined ? en : m[2] === "역" ? `${en} Station` : `${en}-${romanize(m[2])}`
}

/** 앞에서부터 가장 긴 땅 이름을 떼어 낸다: 상암동멸치국수 → [Sangam-dong, 멸치국수] */
function leadingPlace(text: string): [string, string] | null {
  for (let n = Math.min(text.length, LONGEST + 1); n >= 2; n -= 1) {
    const en = place(text.slice(0, n))
    if (en) return [en, text.slice(n)]
  }
  return null
}

function plain(text: string): string {
  const lead = leadingPlace(text)
  if (lead && (lead[1] === "" || segment(lead[1])[0].known)) return [lead[0], lead[1] && plain(lead[1])].filter(Boolean).join(" ")
  // 뒤가 땅 이름이면 (개성손만두합정, 홍대서교) 거기서 나눈다
  for (let at = 1; at < text.length - 1; at += 1) {
    const en = place(text.slice(at))
    if (en && (segment(text.slice(0, at)).every((p) => p.known) || at >= 2)) return `${plain(text.slice(0, at))} ${en}`
  }
  return segment(text)
    .map((p) => p.en)
    .join(" ")
}

/** 한글로만 된 한 덩어리. first: 이름의 첫 덩어리 ("점"만 떼면 이름이 사라질 수 있어 땅 이름일 때만 지점으로 본다) */
function hangul(text: string, first: boolean): string {
  const last = segment(text).at(-1)!
  for (const [suffix, en] of BRANCH_WORDS) {
    if (!text.endsWith(suffix) || (last.known && last.ko.length > suffix.length && last.ko.endsWith(suffix))) continue
    const stem = text.slice(0, -suffix.length)
    if (!stem) return first ? capital(romanize(text)) : en
    const words = plain(stem)
    // 반점·주점처럼 "점"으로 끝나는 말과 헷갈리지 않게: 지점 표시는 땅 이름 뒤나 둘째 덩어리부터
    if (suffix.length > 1 || !first || endsWithPlace(stem)) return `${words} ${en}`
  }
  return plain(text)
}

function endsWithPlace(text: string): boolean {
  for (let at = 0; at < text.length - 1; at += 1) if (place(text.slice(at))) return true
  return false
}

const LATIN = /^[\sA-Za-zÀ-ÿ0-9&.,'’!?:;/+-]*[A-Za-zÀ-ÿ]{2}[\sA-Za-zÀ-ÿ0-9&.,'’!?:;/+-]*$/
const AREA_CODE = /^(DMC|MBC|KGIT|LG|KBS)$/ // 상암의 건물·역 이름. 가게의 영어 이름이 아니다

/** 모두 소문자로 적은 영어 이름은 낱말마다 첫 글자를 크게 */
const tidy = (s: string) => (s === s.toLowerCase() ? s.trim().replace(/(^|\s)\S/g, (c) => c.toUpperCase()) : s.trim())

/** 첫소리가 같은지: "시마 Cima", "코너펍 Corner Pub"은 같은 이름을 두 번 적은 것 */
function sameSound(ko: string, latin: string): boolean {
  const key = (s: string) => {
    const w = s.toLowerCase().replace(/[^a-z]/g, "")
    if (/^(c[eiy]|s|z)/.test(w)) return "s"
    if (/^(ch|j|g[eiy])/.test(w)) return "j"
    if (/^(wh|h)/.test(w)) return "h"
    return { c: "k", g: "k", q: "k", b: "p", v: "p", f: "p", d: "t", l: "r" }[w[0]] ?? w[0]
  }
  return key(romanize(ko.replace(/\s/g, ""))) === key(latin)
}

/** 한글 이름과 가게가 적어 둔 영어 이름을 합친다. 뜻이 있는 낱말과 지점 이름은 남긴다: 야키토리 키오(KIO) → Yakitori KIO */
function withLatin(ko: string, latin: string): string {
  const own = tidy(latin)
  const lower = own.toLowerCase()
  let used = false
  const out: string[] = []
  ko.split(/\s+/)
    .filter(Boolean)
    .forEach((token, i) => {
      const isBranch = /점$/.test(token) && (i > 0 || endsWithPlace(token.slice(0, -1)))
      const known = /^[가-힣]+$/.test(token) && (isBranch || place(token) !== null || segment(token).every((p) => p.known))
      const en = known ? hangul(token, i === 0) : ""
      if (known && !lower.includes(en.toLowerCase())) out.push(en)
      else if (!used) {
        out.push(own)
        used = true
      }
    })
  return used ? out.join(" ") : [own, ...out].join(" ")
}

const cache = new Map<string, string>()

/** 가게 이름을 영어로: 구복만두 마포직영점 → Gubok Mandu Mapo Branch */
export function englishName(name: string): string {
  let en = cache.get(name)
  if (en === undefined) {
    en = convert(name)
    if (cache.size > 5000) cache.clear() // 서버 메모리가 끝없이 늘지 않게
    cache.set(name, en)
  }
  return en
}

function convert(name: string): string {
  if (!/[가-힣]/.test(name)) return name
  // 읽는 법만 적은 괄호(한자·가나)와 겹친 지역 이름은 뺀다
  let text = name.replace(/디엠씨\s*\(DMC\)/g, "DMC").replace(/[([][^()[\]A-Za-z0-9가-힣]+[)\]]/g, "")
  // 한글 이름(영어 이름)
  const paren = /^([^()A-Za-z]*[가-힣][^()A-Za-z]*)[([]([^()[\]]+)[)\]](.*)$/.exec(text)
  if (paren && LATIN.test(paren[2]) && !AREA_CODE.test(paren[2].trim())) {
    return [withLatin(paren[1], paren[2]), convertRuns(paren[3], false)].filter(Boolean).join(" ")
  }
  // 한글 이름 영어 이름
  const pair = /^([가-힣\s]+?)\s*([A-Za-z][\sA-Za-zÀ-ÿ0-9&.,'’!?-]{2,})$/.exec(text)
  if (pair && !AREA_CODE.test(pair[2].trim()) && sameSound(pair[1].trim(), pair[2])) return withLatin(pair[1], pair[2])
  // 같은 이름을 괄호에 또 적었으면 하나만: 비에이치씨 공덕점 (BHC 공덕점)
  const twice = /^([^()]+)\(([^()]+)\)$/.exec(text)
  if (twice && convertRuns(twice[1], true) === convertRuns(twice[2], true)) return convertRuns(twice[1], true)
  // 괄호 안이 지점 이름이면 괄호를 벗긴다: 진대감(마포점)
  text = text.replace(/\s*[([]([^()[\]]*점)[)\]]/g, " $1")
  return convertRuns(text, true)
}

/** 한글·숫자·그 밖의 글자가 섞인 이름을 덩어리마다 바꾼다 */
function convertRuns(text: string, first: boolean): string {
  let out = ""
  for (const [run] of text.matchAll(/\d+\s*호점|\d+층|[가-힣]+|[^가-힣\d]+|\d+/g)) {
    let en = run
    if (/호점$/.test(run)) en = `Branch ${parseInt(run, 10)}`
    else if (/층$/.test(run)) en = `${parseInt(run, 10)}F`
    else if (run === "역" && out) en = "Station"
    else if (/^[가-힣]/.test(run)) en = hangul(run, first && !/[가-힣A-Za-z]/.test(out))
    // 붙여 쓴 한글과 영어·숫자 사이를 띄운다
    const glue = /[\p{L}\p{N})\]&!?.]$/u.test(out) && /^[\p{L}\p{N}([&]/u.test(en) ? " " : ""
    out += glue + en
  }
  return out.replace(/\s+/g, " ").trim()
}

/** 동네 이름: 마포구 → Mapo-gu, 망원동 → Mangwon-dong, 성수동1가 → Seongsu-dong 1-ga */
export function englishPlace(name: string): string {
  return name
    .split(/\s+/)
    .map((word) => {
      const ga = /^([가-힣]+)동(\d+)가$/.exec(word)
      if (ga) return `${capital(romanize(ga[1]))}-dong ${ga[2]}-ga`
      const m = /^([가-힣]+)(시|군|구|동|읍|면|리|가)$/.exec(word)
      if (m) return `${capital(romanize(m[1]))}-${romanize(m[2])}`
      return /^[가-힣]+$/.test(word) ? capital(romanize(word)) : word
    })
    .join(" ")
}
