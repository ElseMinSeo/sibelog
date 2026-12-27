// 한글 → 로마자. 국립국어원 로마자 표기법(소리 나는 대로)을 따른다: 종로 Jongno, 신라 Silla, 떡볶이 tteokbokki.
// 된소리되기는 표기법대로 적지 않고, ㄴ 첨가(알약 allyak 같은 것)는 낱말 뜻을 알아야 해서 넣지 않았다.

const INITIAL = ["g", "kk", "n", "d", "tt", "r", "m", "b", "pp", "s", "ss", "", "j", "jj", "ch", "k", "t", "p", "h"]
const VOWEL = ["a", "ae", "ya", "yae", "eo", "e", "yeo", "ye", "o", "wa", "wae", "oe", "yo", "u", "wo", "we", "wi", "yu", "eu", "ui", "i"]
/** 받침 28개: [뒤가 모음일 때, 끝이거나 뒤가 자음일 때] */
const FINAL = [
  ["", ""], ["g", "k"], ["kk", "k"], ["ks", "k"], ["n", "n"], ["nj", "n"], ["n", "n"], ["d", "t"], ["r", "l"], ["lg", "k"],
  ["lm", "m"], ["lb", "l"], ["ls", "l"], ["lt", "l"], ["lp", "p"], ["r", "l"], ["m", "m"], ["b", "p"], ["ps", "p"], ["s", "t"],
  ["ss", "t"], ["ng", "ng"], ["j", "t"], ["ch", "t"], ["k", "k"], ["t", "t"], ["p", "p"], ["", "t"],
] as const

const [G, N, D, R, M, S, SILENT, J] = [0, 2, 3, 5, 6, 9, 11, 12]
const H_FINALS = [6, 15, 27] // ㄶ ㅀ ㅎ
const ASPIRATED: Record<number, string> = { [G]: "k", [D]: "t", [J]: "ch" }
const NASAL: Record<string, string> = { k: "ng", t: "n", p: "m" }

/** 앞 글자의 받침과 다음 글자의 첫소리가 만나는 자리의 로마자 */
export function junction(final: number, initial: number): string {
  if (initial === SILENT) return FINAL[final][0]
  const next = INITIAL[initial]
  if (final === 0) return next
  const closed = FINAL[final][1]
  if (H_FINALS.includes(final)) {
    const rest = final === 27 ? "" : closed // 좋다 jota, 많다 manta
    if (ASPIRATED[initial]) return rest + ASPIRATED[initial]
    if (initial === S) return rest + next
  }
  if (initial === N || initial === M) return closed === "l" && initial === N ? "ll" : (NASAL[closed] ?? closed) + next
  if (initial === R) return closed === "l" || closed === "n" ? "ll" : `${NASAL[closed] ?? closed}n`
  return closed + next
}

export const jamo = { INITIAL, VOWEL, FINAL, SILENT }

/** 한글 한 글자 → [첫소리, 가운뎃소리, 받침] 번호 */
function split(ch: string): [number, number, number] {
  const code = ch.charCodeAt(0) - 0xac00
  return [Math.floor(code / 588), Math.floor((code % 588) / 28), code % 28]
}

/** 한글로만 된 낱말을 소문자 로마자로 */
export function romanize(hangul: string): string {
  const syllables = [...hangul].map(split)
  let out = INITIAL[syllables[0]?.[0] ?? SILENT]
  syllables.forEach(([, vowel, final], i) => {
    const next = syllables[i + 1]
    out += VOWEL[vowel]
    if (!next) out += FINAL[final][1]
    // 구개음화: 해돋이 haedoji, 같이 gachi
    else if (next[0] === SILENT && next[1] === 20 && (final === 7 || final === 25)) out += final === 7 ? "j" : "ch"
    else out += junction(final, next[0])
  })
  return out
}
