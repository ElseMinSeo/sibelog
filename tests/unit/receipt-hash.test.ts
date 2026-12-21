// @vitest-environment node
import sharp from "sharp"
import { describe, expect, it } from "vitest"
import { RECEIPT_FLAGS } from "@/config/rating"
import { receiptFingerprint } from "@/lib/receipt-hash"

// 시험용으로 그린 영수증 (실제 가게 영수증이 아니다). 어두운 탁자 위 종이 한 장.
function drawn(lines: string[], dx = 0) {
  const text = lines.map((l, i) => `<text x="40" y="${80 + i * 60}" font-size="34" font-family="sans-serif" fill="#111">${l}</text>`).join("")
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="900" height="1600"><rect width="900" height="1600" fill="#3a3a3a"/>
    <g transform="translate(${150 + dx} 100)"><rect width="600" height="1400" fill="#f4f2ec"/>${text}</g></svg>`
  return sharp(Buffer.from(svg)).jpeg({ quality: 85 }).toBuffer()
}

const LINES = ["Mangwon Dumpling", "Seoul Mapo", "2026-12-15 19:32", "Gogi mandu 2  12,000", "Total 12,000", "Approval 12345678"]

function distance(a: string, b: string) {
  let bits = 0
  for (let i = 0; i < a.length; i += 1) {
    let x = parseInt(a[i], 16) ^ parseInt(b[i], 16)
    for (; x; x >>= 1) bits += x & 1
  }
  return bits
}

describe("receiptFingerprint", () => {
  it("512비트(16진수 128자)를 만든다", async () => {
    expect(await receiptFingerprint(await drawn(LINES))).toMatch(/^[0-9a-f]{128}$/)
  })

  it("다시 저장하거나 줄이거나 밝게 하거나 날짜·승인번호를 고친 사진은 거의 같다", async () => {
    const base = await drawn(LINES)
    const original = (await receiptFingerprint(base))!
    const edits = [
      await sharp(base).jpeg({ quality: 60 }).toBuffer(),
      await sharp(base).resize(1200).jpeg({ quality: 70 }).toBuffer(),
      await sharp(base).modulate({ brightness: 1.15 }).jpeg().toBuffer(),
      await drawn(LINES.map((l) => l.replace("12-15", "12-19").replace("12345678", "87654321"))),
    ]
    for (const edit of edits) expect(distance(original, (await receiptFingerprint(edit))!)).toBeLessThanOrEqual(RECEIPT_FLAGS.similarBits)
  })

  it("다르게 찍은 다른 영수증은 멀다", async () => {
    const original = (await receiptFingerprint(await drawn(LINES)))!
    const other = (await receiptFingerprint(await drawn(["Hapjeong Noodle", "Seoul Mapo", "2026-12-17 13:02", "Kalguksu 2  18,000", "Total 18,000"], -30)))!
    expect(distance(original, other)).toBeGreaterThan(RECEIPT_FLAGS.similarBits * 3)
  })

  it("사진이 아니면 null", async () => {
    expect(await receiptFingerprint(new Uint8Array([0xff, 0xd8, 0xff, 0x00, 0x01]))).toBeNull()
  })
})
