// 공공데이터 CSV 한 줄 → 가게 (SPEC §7-1).
// 이름은 다듬어 보여 주되, 같은 가게인지는 관리번호(license_no)로만 판단한다.
import { BUSINESS_TYPE_CATEGORY } from "../../config/public-data.ts"
import { ADDRESS_MAX, ADDRESS_MIN, NAME_MAX } from "../../config/rating.ts"
import { parseAddress } from "../rating/address.ts"
import { toWgs84 } from "./coords.ts"

export type PublicRow = {
  license_no: string
  name: string
  address: string
  district: string
  region: string
  lat: number | null
  lng: number | null
  /** 우리 분류 이름. 업태가 BUSINESS_TYPE_CATEGORY에 없으면 null (새로 넣지 않는다). */
  category: string | null
  /** 원자료의 업태 (보고용) */
  business_type: string
  business_status: "open" | "closed"
}

export type SkipReason = "no_license" | "no_name" | "no_status" | "paused" | "bad_address"

export type Columns = Record<"license" | "name" | "road" | "jibun" | "statusCode" | "statusName" | "type" | "x" | "y", number>

const ALIASES: Record<Exclude<keyof Columns, "x" | "y">, string[]> = {
  license: ["관리번호", "인허가번호"],
  name: ["사업장명", "업소명"],
  road: ["도로명전체주소", "도로명주소", "소재지도로명주소"],
  jibun: ["소재지전체주소", "지번주소", "소재지지번주소", "소재지주소"],
  statusCode: ["영업상태구분코드", "영업상태코드"],
  statusName: ["영업상태명"],
  type: ["업태구분명", "위생업태명"],
}

const normalizeHeader = (h: string) => h.replace(/^﻿/, "").replace(/[\s()]/g, "").toLowerCase()

/** 머리글에서 쓸 열의 위치를 찾는다. 없는 열은 -1. 꼭 필요한 열이 없으면 멈춘다(조용히 잘못 넣지 않게). */
export function resolveColumns(header: string[]): Columns {
  const names = header.map(normalizeHeader)
  const find = (aliases: string[]) => {
    for (const a of aliases) {
      const at = names.indexOf(normalizeHeader(a))
      if (at >= 0) return at
    }
    return -1
  }
  const cols: Columns = {
    license: find(ALIASES.license),
    name: find(ALIASES.name),
    road: find(ALIASES.road),
    jibun: find(ALIASES.jibun),
    statusCode: find(ALIASES.statusCode),
    statusName: find(ALIASES.statusName),
    type: find(ALIASES.type),
    // "좌표정보x(epsg5174)", "좌표정보(X)" 둘 다
    x: names.findIndex((n) => n.startsWith("좌표정보x")),
    y: names.findIndex((n) => n.startsWith("좌표정보y")),
  }

  const missing = [
    cols.license < 0 && ALIASES.license.join(" 또는 "),
    cols.name < 0 && ALIASES.name.join(" 또는 "),
    cols.road < 0 && cols.jibun < 0 && "도로명전체주소 또는 소재지전체주소",
    cols.statusCode < 0 && cols.statusName < 0 && "영업상태구분코드 또는 영업상태명",
    cols.type < 0 && ALIASES.type.join(" 또는 "),
    cols.x < 0 && "좌표정보x",
    cols.y < 0 && "좌표정보y",
  ].filter(Boolean)
  if (missing.length > 0) {
    throw new Error(`CSV 머리글에서 찾지 못한 열: ${missing.join(", ")}\n이 파일의 머리글: ${header.slice(0, 40).join(", ")}`)
  }
  return cols
}

/** 회사 표시(㈜, (주), 주식회사 등)를 빼고 띄어쓰기를 정리한다. */
export function cleanName(raw: string): string {
  return raw
    .replace(/㈜|\(\s*(주|유|사|재|합)\s*\)|주식회사|유한회사/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, NAME_MAX)
}

// 영업상태구분코드: 01 영업/정상, 02 휴업, 03 폐업, 그 밖(취소·말소·전출 등)은 문을 닫은 것으로 본다.
function statusOf(code: string, name: string): "open" | "closed" | "paused" | null {
  if (code) {
    const n = Number(code)
    return n === 1 ? "open" : n === 2 ? "paused" : "closed"
  }
  const t = name.replace(/\s/g, "")
  if (!t) return null
  if (t === "영업/정상" || t === "영업") return "open"
  return t.includes("휴업") ? "paused" : "closed"
}

const CATEGORY = new Map(Object.entries(BUSINESS_TYPE_CATEGORY).map(([k, v]) => [k.replace(/\s/g, ""), v]))

export function toPublicRow(record: string[], cols: Columns): { ok: true; row: PublicRow } | { ok: false; reason: SkipReason } {
  const get = (i: number) => (i >= 0 ? (record[i] ?? "").replace(/\s+/g, " ").trim() : "")

  const license = get(cols.license)
  if (!license || license.length > 60) return { ok: false, reason: "no_license" }

  // 휴업은 잠시 닫은 것이라 넣지도, 폐업으로 바꾸지도 않는다
  const status = statusOf(get(cols.statusCode), get(cols.statusName))
  if (!status) return { ok: false, reason: "no_status" }
  if (status === "paused") return { ok: false, reason: "paused" }

  const name = cleanName(get(cols.name))
  if (!name) return { ok: false, reason: "no_name" }

  const road = get(cols.road)
  const jibun = get(cols.jibun)
  const fromRoad = road ? parseAddress(road) : null
  const fromJibun = jibun ? parseAddress(jibun) : null
  const place = fromRoad ?? fromJibun
  const address = (fromRoad ? road : jibun).slice(0, ADDRESS_MAX)
  if (!place || address.length < ADDRESS_MIN) return { ok: false, reason: "bad_address" }
  // 도로명 주소에 "(연희동)"이 없으면 동 자리에 구가 들어온다. 그때는 지번 주소의 동을 쓴다.
  const roadHasDong = fromRoad !== null && fromRoad.region !== fromRoad.district.split(" ").at(-1)
  const region = (roadHasDong ? fromRoad.region : fromJibun?.region) ?? place.region

  const coords = toWgs84(toNumber(get(cols.x)), toNumber(get(cols.y)))
  const businessType = get(cols.type)

  return {
    ok: true,
    row: {
      license_no: license,
      name,
      address,
      district: place.district,
      region,
      lat: coords?.lat ?? null,
      lng: coords?.lng ?? null,
      category: CATEGORY.get(businessType.replace(/\s/g, "")) ?? null,
      business_type: businessType,
      business_status: status,
    },
  }
}

const toNumber = (s: string) => (s ? Number(s.replace(/,/g, "")) : Number.NaN)
