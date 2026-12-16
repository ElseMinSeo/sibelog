import { describe, expect, it } from "vitest"
import { canAutoVerify, dedupeKey, imageType, nameOnReceipt, readReceipt, receiptDates, todayKst } from "@/lib/receipt"

const TODAY = "2026-12-16"

// 시험용으로 만든 영수증 글자 (실제 가게 영수증이 아니다)
const RECEIPT = `망원 손만두 망원점
사업자번호 123-45-67890 대표 홍길동
서울 마포구 망원로 1  TEL 02-123-4567
[매출일] 2026-12-15 19:32:10
고기만두 2 12,000
합계 12,000
카드번호 1234-56**-****-7890
승인번호: 30012345
거래일시 26/12/15 19:33`

describe("todayKst", () => {
  it("한국 시간으로 날짜를 센다", () => {
    expect(todayKst(Date.parse("2026-12-15T14:59:00Z"))).toBe("2026-12-15")
    expect(todayKst(Date.parse("2026-12-15T15:00:00Z"))).toBe("2026-12-16")
  })
})

describe("receiptDates", () => {
  it("여러 모양의 날짜를 글에 나온 순서대로 읽는다", () => {
    expect(receiptDates(RECEIPT, TODAY)).toEqual(["2026-12-15", "2026-12-15"])
    expect(receiptDates("2026년 12월 1일 (월)", TODAY)).toEqual(["2026-12-01"])
    expect(receiptDates("2026.11.30 / 26.12.02", TODAY)).toEqual(["2026-11-30", "2026-12-02"])
  })

  it("사업자번호, 전화번호, 카드번호는 날짜로 읽지 않는다", () => {
    expect(receiptDates("123-45-67890 010-1234-5678 02-12-3456 1234-56**-****-7890", TODAY)).toEqual([])
  })

  it("없는 날짜, 앞날, 400일보다 오래된 날짜는 뺀다", () => {
    expect(receiptDates("2026-02-30 2026-13-01", TODAY)).toEqual([])
    expect(receiptDates("2026-12-17", TODAY)).toEqual([])
    expect(receiptDates("2025-11-01", TODAY)).toEqual([])
    expect(receiptDates("2025-11-12", TODAY)).toEqual(["2025-11-12"])
  })
})

describe("readReceipt", () => {
  it("첫 날짜와 승인번호를 읽는다", () => {
    expect(readReceipt(RECEIPT, TODAY)).toEqual({ date: "2026-12-15", approvalNo: "30012345" })
  })

  it("못 읽은 것은 null", () => {
    expect(readReceipt("고기만두 12,000", TODAY)).toEqual({ date: null, approvalNo: null })
  })
})

describe("dedupeKey", () => {
  it("날짜와 승인번호가 다 있을 때만 만든다", () => {
    expect(dedupeKey({ date: "2026-12-15", approvalNo: "30012345" })).toBe("2026-12-15|30012345")
    expect(dedupeKey({ date: "2026-12-15", approvalNo: null })).toBeNull()
    expect(dedupeKey({ date: null, approvalNo: "30012345" })).toBeNull()
  })
})

describe("nameOnReceipt", () => {
  it("띄어쓰기·줄바꿈·기호를 무시하고 가게 이름을 찾는다", () => {
    expect(nameOnReceipt(RECEIPT, "망원 손만두")).toBe(true)
    expect(nameOnReceipt(RECEIPT, "망원손만두 망원점")).toBe(true)
    expect(nameOnReceipt("망원\n손만두", "망원손만두")).toBe(true)
    expect(nameOnReceipt("(주)망원손만두", "망원손만두")).toBe(true)
  })

  it("가게 이름의 괄호 안 표기는 빼고 찾는다", () => {
    expect(nameOnReceipt(RECEIPT, "망원 손만두(본점)")).toBe(true)
  })

  it("다른 가게, 다른 지점이면 못 찾는다", () => {
    expect(nameOnReceipt(RECEIPT, "연희 손만두")).toBe(false)
    expect(nameOnReceipt("교촌치킨 합정점", "교촌치킨 망원점")).toBe(false)
  })

  it("한 글자 이름은 아무 데나 걸리므로 찾았다고 하지 않는다", () => {
    expect(nameOnReceipt(RECEIPT, "망")).toBe(false)
  })
})

describe("canAutoVerify", () => {
  const facts = { date: "2026-09-17", approvalNo: "30012345" }
  const name = "망원 손만두"
  it("가게 이름이 있고 날짜가 기간 안이며 승인번호가 있으면 바로 인증한다", () => {
    expect(canAutoVerify(facts, true, name, TODAY, 90)).toBe(true)
  })
  it("기간을 넘었거나, 이름·날짜·승인번호를 못 읽었으면 운영자에게 넘긴다", () => {
    expect(canAutoVerify({ ...facts, date: "2026-09-16" }, true, name, TODAY, 90)).toBe(false)
    expect(canAutoVerify(facts, false, name, TODAY, 90)).toBe(false)
    expect(canAutoVerify({ ...facts, date: null }, true, name, TODAY, 90)).toBe(false)
    // 승인번호 없는 종이(손글씨 메모 등)
    expect(canAutoVerify({ ...facts, approvalNo: null }, true, name, TODAY, 90)).toBe(false)
  })
  it("짧은 가게 이름은 다른 가게 영수증의 메뉴 줄에도 걸리므로 운영자에게 넘긴다", () => {
    expect(nameOnReceipt("어느 분식\n칼국수 1 8,000", "칼국수")).toBe(true)
    expect(canAutoVerify(facts, true, "칼국수", TODAY, 90)).toBe(false)
    expect(canAutoVerify(facts, true, "김밥 (본점)", TODAY, 90)).toBe(false)
  })
})

describe("imageType", () => {
  it("첫 바이트로 JPEG·PNG·WebP를 알아본다", () => {
    expect(imageType(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))).toEqual({ ext: "jpg", mime: "image/jpeg" })
    expect(imageType(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))?.ext).toBe("png")
    expect(imageType(new Uint8Array([...Buffer.from("RIFF"), 0, 0, 0, 0, ...Buffer.from("WEBP")]))?.ext).toBe("webp")
  })
  it("다른 파일은 받지 않는다", () => {
    expect(imageType(new TextEncoder().encode("<svg xmlns="))).toBeNull()
    expect(imageType(new Uint8Array([0x25, 0x50, 0x44, 0x46]))).toBeNull() // PDF
    expect(imageType(new Uint8Array([]))).toBeNull()
  })
})
