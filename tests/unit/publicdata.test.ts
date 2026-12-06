// @vitest-environment node
import { fileURLToPath } from "node:url"
import { describe, expect, it } from "vitest"
import { toWgs84 } from "@/lib/publicdata/coords"
import { readCsvRecords } from "@/lib/publicdata/csv"
import { cleanName, resolveColumns, toPublicRow } from "@/lib/publicdata/row"

const fixture = (name: string) => fileURLToPath(new URL(`../fixtures/public-data/${name}`, import.meta.url))

async function readAll(path: string) {
  const out: string[][] = []
  for await (const r of readCsvRecords(path)) out.push(r)
  return out
}

describe("toWgs84 (EPSG:5174 → WGS84)", () => {
  // 기대값: pyproj(PROJ, EPSG 공식 변환)로 구한 값. proj4와는 10cm 안쪽 차이라 0.5m(소수 5자리)까지 본다
  it.each([
    ["서울시청", 197981.44, 451559.874, 37.56632, 126.97794],
    ["망원동", 191536.166, 450418.584, 37.556, 126.905],
    ["해운대", 396780.661, 186528.987, 35.1587, 129.1604],
    ["제주시", 156361.102, 450.982, 33.4996, 126.5312],
  ])("%s", (_, x, y, lat, lng) => {
    const p = toWgs84(x, y)!
    expect(p.lat).toBeCloseTo(lat, 5)
    expect(p.lng).toBeCloseTo(lng, 5)
  })

  it("좌표가 없거나 0이거나 한국 밖이면 null", () => {
    expect(toWgs84(Number.NaN, 450000)).toBeNull()
    expect(toWgs84(0, 0)).toBeNull()
    expect(toWgs84(9_000_000, 9_000_000)).toBeNull()
  })
})

describe("cleanName", () => {
  it("회사 표시를 빼고 띄어쓰기를 정리한다", () => {
    expect(cleanName("(주)시험  시청식당")).toBe("시험 시청식당")
    expect(cleanName("㈜시험식당")).toBe("시험식당")
    expect(cleanName("시험 카페 주식회사")).toBe("시험 카페")
    expect(cleanName("(유)시험식당 (본점)")).toBe("시험식당 (본점)")
  })
  it("60자로 자른다", () => {
    expect(cleanName("가".repeat(80))).toHaveLength(60)
  })
})

describe("resolveColumns", () => {
  it("다른 이름의 머리글도 찾는다", () => {
    const cols = resolveColumns(["﻿인허가번호", "업소명", "지번주소", "영업상태명", "위생업태명", "좌표정보(X)", "좌표정보(Y)"])
    expect(cols).toMatchObject({ license: 0, name: 1, road: -1, jibun: 2, statusCode: -1, statusName: 3, type: 4, x: 5, y: 6 })
  })
  it("필요한 열이 없으면 무엇이 없는지 말하고 멈춘다", () => {
    expect(() => resolveColumns(["관리번호", "사업장명", "도로명전체주소"])).toThrow(/영업상태.*업태구분명.*좌표정보x.*좌표정보y/)
  })
})

describe("CSV 읽기와 가게 변환 (시험용 CSV)", () => {
  it("UTF-8과 CP949(엑셀 한글) 파일을 똑같이 읽는다", async () => {
    const utf8 = await readAll(fixture("sample-utf8.csv"))
    const cp949 = await readAll(fixture("sample-cp949.csv"))
    expect(utf8).toHaveLength(9)
    expect(cp949).toEqual(utf8)
    expect(utf8[0][3]).toBe("관리번호") // BOM이 빠졌다
  })

  it("줄마다 가게로 바꾼다", async () => {
    const [header, ...rows] = await readAll(fixture("sample-utf8.csv"))
    const cols = resolveColumns(header)
    const out = rows.map((r) => toPublicRow(r, cols))

    expect(out[0]).toEqual({
      ok: true,
      row: {
        license_no: "TEST-0001",
        name: "시험 시청식당",
        address: "서울특별시 중구 세종대로 110, 1층 (태평로1가)",
        district: "중구",
        region: "태평로1가",
        lat: expect.closeTo(37.56632, 5),
        lng: expect.closeTo(126.97794, 5),
        category: "한식",
        business_type: "한식",
        business_status: "open",
      },
    })
    // 도로명 주소가 없으면 지번 주소
    expect(out[1]).toMatchObject({ ok: true, row: { address: "서울특별시 마포구 망원동 1-2", region: "망원동", category: "중식" } })
    expect(out[2]).toMatchObject({ ok: true, row: { business_status: "closed" } })
    expect(out[3]).toEqual({ ok: false, reason: "paused" }) // 휴업은 건드리지 않는다
    expect(out[4]).toMatchObject({ ok: true, row: { category: null, business_type: "정종/대포집/소주방" } })
    expect(out[5]).toMatchObject({ ok: true, row: { district: "해운대구", region: "우동", category: "해산물" } })
    // 도로명 주소에 (동)이 없으면 지번 주소의 동, 좌표가 없으면 null
    expect(out[6]).toMatchObject({ ok: true, row: { name: "시험 카페", region: "연희동", lat: null, lng: null, category: "카페·디저트" } })
    expect(out[7]).toEqual({ ok: false, reason: "no_license" })
  })

  it("영업 상태 코드가 없으면 영업상태명으로, 둘 다 없으면 건너뛴다", () => {
    const cols = resolveColumns(["관리번호", "사업장명", "소재지전체주소", "영업상태명", "업태구분명", "좌표정보x", "좌표정보y"])
    const base = ["T-9", "시험식당", "서울특별시 마포구 망원동 9", "", "한식", "", ""]
    const withStatus = (s: string) => base.map((v, i) => (i === 3 ? s : v))
    expect(toPublicRow(withStatus("영업/정상"), cols)).toMatchObject({ ok: true, row: { business_status: "open" } })
    expect(toPublicRow(withStatus("폐업"), cols)).toMatchObject({ ok: true, row: { business_status: "closed" } })
    expect(toPublicRow(withStatus(""), cols)).toEqual({ ok: false, reason: "no_status" })
  })

  it("주소를 읽지 못하면 건너뛴다", () => {
    const cols = resolveColumns(["관리번호", "사업장명", "소재지전체주소", "영업상태구분코드", "업태구분명", "좌표정보x", "좌표정보y"])
    expect(toPublicRow(["T-9", "시험식당", "어딘가", "01", "한식", "", ""], cols)).toEqual({ ok: false, reason: "bad_address" })
    expect(toPublicRow(["T-9", "㈜", "서울특별시 마포구 망원동 9", "01", "한식", "", ""], cols)).toEqual({ ok: false, reason: "no_name" })
  })
})
