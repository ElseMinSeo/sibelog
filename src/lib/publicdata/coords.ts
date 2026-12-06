import proj4 from "proj4"
import { KOREA_BOUNDS, PUBLIC_DATA_CRS } from "../../config/public-data.ts"

const converter = proj4(PUBLIC_DATA_CRS, "WGS84")

/** 공공데이터 좌표(EPSG:5174, m) → 위도·경도(WGS84). 없거나 0이거나 한국 밖이면 null. 소수 7자리(약 1cm). */
export function toWgs84(x: number, y: number): { lat: number; lng: number } | null {
  if (!Number.isFinite(x) || !Number.isFinite(y) || x === 0 || y === 0) return null
  const [lng, lat] = converter.forward([x, y])
  const b = KOREA_BOUNDS
  if (!(lat >= b.latMin && lat <= b.latMax && lng >= b.lngMin && lng <= b.lngMax)) return null
  return { lat: round7(lat), lng: round7(lng) }
}

function round7(v: number): number {
  return Math.round(v * 1e7) / 1e7
}
