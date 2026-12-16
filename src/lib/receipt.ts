import { normalizeName } from "@/lib/rating/duplicate"

// 영수증 인증에 쓰는 판단. 글자 읽기(OCR) 결과에서 날짜·승인번호·가게 이름만 본다.
// 금액·카드 번호 같은 나머지 글자는 보지도 남기지도 않는다.

const DAY_MS = 86_400_000

/** 오늘 날짜 (한국 시간) YYYY-MM-DD */
export function todayKst(now = Date.now()) {
  return new Date(now + 9 * 3_600_000).toISOString().slice(0, 10)
}

function daysBetween(from: string, to: string) {
  return Math.round((Date.parse(to) - Date.parse(from)) / DAY_MS)
}

function toDate(y: number, m: number, d: number): string | null {
  const t = new Date(Date.UTC(y, m - 1, d))
  // 13월, 2월 30일 같은 날짜는 Date가 다음 달로 넘기므로 되돌려 보고 거른다
  if (t.getUTCFullYear() !== y || t.getUTCMonth() !== m - 1 || t.getUTCDate() !== d) return null
  return t.toISOString().slice(0, 10)
}

// 2026-12-15, 2026.12.15, 2026/12/15, 2026년 12월 15일
const FULL_DATE = /(20\d{2})\s*[-./년]\s*(\d{1,2})\s*[-./월]\s*(\d{1,2})/g
// 26-12-15, 26/12/15 (카드 전표). 앞뒤에 숫자나 구분자가 붙은 것(사업자번호, 전화번호)은 빼려고 둘레를 본다.
const SHORT_DATE = /(?<![\d\-./])(\d{2})[-./](\d{1,2})[-./](\d{1,2})(?![\d\-./])/g
const APPROVAL_NO = /승인\s*번호\s*[:：]?\s*(\d{6,12})/

/** 영수증에 찍힌 날짜 가운데 오늘 이전 400일 안의 것을 글에 나온 순서대로. */
export function receiptDates(text: string, today: string): string[] {
  const found: { at: number; date: string }[] = []
  for (const m of text.matchAll(FULL_DATE)) {
    const date = toDate(Number(m[1]), Number(m[2]), Number(m[3]))
    if (date) found.push({ at: m.index, date })
  }
  for (const m of text.matchAll(SHORT_DATE)) {
    const date = toDate(2000 + Number(m[1]), Number(m[2]), Number(m[3]))
    if (date) found.push({ at: m.index, date })
  }
  return found
    .filter(({ date }) => date <= today && daysBetween(date, today) <= 400)
    .sort((a, b) => a.at - b.at)
    .map(({ date }) => date)
}

export type ReceiptFacts = { date: string | null; approvalNo: string | null }

export function readReceipt(text: string, today: string): ReceiptFacts {
  return { date: receiptDates(text, today)[0] ?? null, approvalNo: APPROVAL_NO.exec(text)?.[1] ?? null }
}

/** 같은 영수증을 두 평가에 쓰지 못하게 하는 열쇠. 날짜와 승인번호를 둘 다 읽었을 때만. */
export function dedupeKey(facts: ReceiptFacts) {
  return facts.date && facts.approvalNo ? `${facts.date}|${facts.approvalNo}` : null
}

/** 가게 이름이 영수증 글자 안에 있는지. 띄어쓰기·기호·줄바꿈은 무시하고, 이름의 괄호 안(본점 등)은 빼고 찾는다. */
export function nameOnReceipt(text: string, restaurantName: string) {
  const name = normalizeName(restaurantName)
  return name.length >= 2 && text.toLowerCase().replace(/[^0-9a-z가-힣]/g, "").includes(name)
}

/** 바로 인증할 때 가게 이름(기호·띄어쓰기 뺀 글자 수)의 최소 길이. "김밥", "칼국수" 같은 짧은 이름은 다른 가게 영수증의 메뉴 줄에도 나온다. */
export const AUTO_NAME_MIN = 4

/**
 * 사람이 보지 않고 바로 인증해도 되는지: 가게 이름이 충분히 길고 영수증에 있으며, 날짜가 기간 안이고, 카드 승인번호가 있다
 * (승인번호가 없는 종이 메모·손글씨는 운영자가 본다). 아니면 운영자가 본다 (자동으로 거절하지 않는다).
 */
export function canAutoVerify(facts: ReceiptFacts, nameFound: boolean, restaurantName: string, today: string, maxAgeDays: number) {
  return (
    nameFound &&
    normalizeName(restaurantName).length >= AUTO_NAME_MIN &&
    facts.approvalNo !== null &&
    facts.date !== null &&
    daysBetween(facts.date, today) <= maxAgeDays
  )
}

/** 사진 파일의 첫 바이트로 형식을 확인한다 (파일 이름·브라우저가 알려 준 형식은 믿지 않는다). */
export function imageType(bytes: Uint8Array): { ext: string; mime: string } | null {
  const at = (i: number, ...xs: number[]) => xs.every((x, k) => bytes[i + k] === x)
  if (at(0, 0xff, 0xd8, 0xff)) return { ext: "jpg", mime: "image/jpeg" }
  if (at(0, 0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)) return { ext: "png", mime: "image/png" }
  if (at(0, 0x52, 0x49, 0x46, 0x46) && at(8, 0x57, 0x45, 0x42, 0x50)) return { ext: "webp", mime: "image/webp" }
  return null
}
