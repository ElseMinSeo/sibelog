import { describe, expect, it } from "vitest"
import { parseAddress } from "@/lib/rating/address"

describe("주소에서 시·군·구와 동 뽑기", () => {
  it.each([
    ["서울 서대문구 연희동 1-1", "서대문구", "연희동"],
    ["서울특별시 마포구 망원동 412-3 1층", "마포구", "망원동"],
    ["서울 마포구 월드컵로13길 19 (망원동)", "마포구", "망원동"],
    ["서울 마포구 월드컵로13길 19", "마포구", "마포구"],
    ["경기도 성남시 분당구 정자동 178-1", "성남시 분당구", "정자동"],
    ["경기 양평군 양평읍 양근리 12", "양평군", "양평읍"],
    ["부산 해운대구 우동 1408", "해운대구", "우동"],
    ["제주특별자치도 제주시 연동 291-1", "제주시", "연동"],
    ["서울 중구 을지로3가 315-1", "중구", "을지로3가"],
    ["서울 강남구 역삼1동 123", "강남구", "역삼1동"],
    ["서울 마포구 월드컵로 19 101동 202호", "마포구", "마포구"],
  ])("%s → %s / %s", (address, district, region) => {
    expect(parseAddress(address)).toEqual({ district, region })
  })

  it("세종처럼 시·군·구가 없는 곳은 시·도를 시·군·구로 쓴다", () => {
    expect(parseAddress("세종특별자치시 한누리대로 2130")).toEqual({ district: "세종", region: "세종" })
    expect(parseAddress("세종 조치원읍 신흥리 1")).toEqual({ district: "세종", region: "조치원읍" })
  })

  it("시·군·구를 찾을 수 없으면 null", () => {
    expect(parseAddress("연희로 12")).toBeNull()
    expect(parseAddress("   ")).toBeNull()
  })
})
