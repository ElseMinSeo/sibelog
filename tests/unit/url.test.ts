import { describe, expect, it } from "vitest"
import { kakaoMapUrl, parseRestaurantRef, parseSlugId, restaurantPath, safeNextPath } from "@/lib/url"

describe("가게 주소", () => {
  it("앞의 숫자 id만 믿는다 (이름이 바뀌어도 찾는다)", () => {
    expect(parseSlugId("1042-연희동-손만두")).toBe(1042)
    expect(parseSlugId("1042-%EC%97%B0%ED%9D%AC%EB%8F%99")).toBe(1042)
    expect(parseSlugId("1042")).toBe(1042)
  })

  it("숫자로 시작하지 않으면 null", () => {
    expect(parseSlugId("연희동-손만두")).toBeNull()
    expect(parseSlugId("0-x")).toBeNull()
    expect(parseSlugId("99999999999999999999-x")).toBeNull()
  })

  it("가게 경로는 슬러그를 인코딩한다", () => {
    expect(restaurantPath("7-연희동-손만두")).toBe("/r/7-%EC%97%B0%ED%9D%AC%EB%8F%99-%EC%86%90%EB%A7%8C%EB%91%90")
    expect(restaurantPath("7-연희동-손만두", "review")).toMatch(/\/review$/)
  })
})

describe("로그인 뒤 돌아갈 주소", () => {
  it("우리 사이트 안의 경로만 허용한다", () => {
    expect(safeNextPath("/r/7-x/review")).toBe("/r/7-x/review")
    expect(safeNextPath("/me?tab=1")).toBe("/me?tab=1")
  })

  it("한글·빈칸이 그대로 든 경로도 이동 주소로 쓸 수 있게 바꾼다 (그대로 두면 서버 이동이 500으로 깨진다)", () => {
    expect(safeNextPath("/r/7-연희동/review")).toBe("/r/7-%EC%97%B0%ED%9D%AC%EB%8F%99/review")
    expect(safeNextPath("/search?q=연희동 만두")).toBe("/search?q=%EC%97%B0%ED%9D%AC%EB%8F%99%20%EB%A7%8C%EB%91%90")
    // 이미 인코딩된 경로는 두 번 바꾸지 않는다
    expect(safeNextPath("/r/7-%EC%97%B0/review")).toBe("/r/7-%EC%97%B0/review")
  })

  it("다른 사이트로 보내는 값은 홈으로 바꾼다", () => {
    for (const bad of ["https://evil.example", "//evil.example", "/\\evil.example", "javascript:alert(1)", "", null, undefined]) {
      expect(safeNextPath(bad)).toBe("/")
    }
  })
})

describe("운영자: 가게 번호나 주소 붙여넣기", () => {
  it("번호, 경로, 전체 주소를 모두 받는다", () => {
    expect(parseRestaurantRef("42")).toBe(42)
    expect(parseRestaurantRef(" /r/42-연희동-손만두 ")).toBe(42)
    expect(parseRestaurantRef("https://example.com/r/42-%EC%97%B0/review")).toBe(42)
  })

  it("가게 주소가 아니면 null", () => {
    expect(parseRestaurantRef("손만두")).toBeNull()
    expect(parseRestaurantRef("https://example.com/me")).toBeNull()
  })
})

describe("kakaoMapUrl", () => {
  it("좌표가 있으면 그 자리에 가게 이름으로 핀을 꽂는다", () => {
    expect(kakaoMapUrl({ name: "시험 시청식당", address: "서울특별시 중구 세종대로 110", lat: 37.5663196, lng: 126.9779402 })).toBe(
      "https://map.kakao.com/link/map/%EC%8B%9C%ED%97%98%20%EC%8B%9C%EC%B2%AD%EC%8B%9D%EB%8B%B9,37.5663196,126.9779402",
    )
  })
  it("이름의 쉼표는 링크 구분자와 헷갈리지 않게 뺀다", () => {
    expect(kakaoMapUrl({ name: "가,나", address: "x", lat: 37.5, lng: 127 })).toBe("https://map.kakao.com/link/map/%EA%B0%80%20%EB%82%98,37.5,127")
  })
  it("좌표가 없으면 주소로 검색한다", () => {
    expect(kakaoMapUrl({ name: "시험식당", address: "서울 마포구 망원동 1", lat: null, lng: null })).toBe(
      "https://map.kakao.com/link/search/%EC%84%9C%EC%9A%B8%20%EB%A7%88%ED%8F%AC%EA%B5%AC%20%EB%A7%9D%EC%9B%90%EB%8F%99%201",
    )
  })
})
