// 공공데이터 「전국일반음식점표준데이터」 CSV → 가게 목록 (SPEC §7-1)
//
//   npm run import:public-data -- <CSV 파일> --only 서울특별시 --dry-run   먼저 세어 보기만 (DB에 안 씀)
//   npm run import:public-data -- <CSV 파일> --only 서울특별시             로컬 DB에 넣기
//   npm run import:public-data -- <CSV 파일> --only 서울특별시 --yes       운영 DB에 넣기 (사람이 확인한 뒤)
//
// 같은 파일을 몇 번 넣어도 된다. 관리번호가 같은 가게는 영업 상태·주소·좌표만 고치고 이름·분류는 그대로 둔다.
// 폐업한 가게는 폐업으로 바꾸고 평가는 남긴다. 휴업은 건드리지 않는다. 새로 넣는 것은 영업 중인 가게만.
// .env.local 의 NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SECRET_KEY 를 쓴다 (이미 있는 환경 변수가 먼저).
import { existsSync } from "node:fs"
import { parseArgs } from "node:util"
import { createClient } from "@supabase/supabase-js"
import { BUSINESS_TYPE_CATEGORY, IMPORT_BATCH_SIZE } from "../src/config/public-data.ts"
import type { Database } from "../src/lib/database.types.ts"
import { readCsvRecords } from "../src/lib/publicdata/csv.ts"
import { type Columns, type PublicRow, type SkipReason, resolveColumns, toPublicRow } from "../src/lib/publicdata/row.ts"

const USAGE = "사용법: npm run import:public-data -- <CSV 파일> [--only 서울특별시] [--dry-run] [--yes]"

const SKIP_LABEL: Record<SkipReason, string> = {
  paused: "휴업",
  no_license: "관리번호 없음",
  no_name: "이름 없음",
  no_status: "영업 상태 없음",
  bad_address: "주소를 읽지 못함",
}

async function main() {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      only: { type: "string" },
      "dry-run": { type: "boolean", default: false },
      yes: { type: "boolean", default: false },
    },
  })
  const file = positionals[0]
  if (!file) throw new Error(USAGE)
  if (!existsSync(file)) throw new Error(`파일이 없습니다: ${file}`)
  const only = values.only?.trim() || null
  const dryRun = values["dry-run"]

  if (existsSync(".env.local")) process.loadEnvFile(".env.local")
  const db = dryRun ? null : connect(values.yes)
  const categoryIds = db ? await loadCategories(db) : new Map<string, number>()

  const stats = { rows: 0, open: 0, closed: 0, noCategory: 0, noCoords: 0, filtered: 0, inserted: 0, updated: 0 }
  const skipped = new Map<SkipReason, number>()
  const unknownTypes = new Map<string, number>()
  let batch: ReturnType<typeof toRpcRow>[] = []

  const flush = async () => {
    if (db && batch.length > 0) {
      const { data, error } = await db.rpc("import_public_restaurants", { p_rows: batch })
      if (error) throw new Error(`DB에 넣다가 멈췄습니다 (${stats.rows}번째 줄 근처): ${error.message}`)
      const result = data as { inserted: number; updated: number }
      stats.inserted += result.inserted
      stats.updated += result.updated
    }
    batch = []
  }

  function toRpcRow(row: PublicRow) {
    return {
      license_no: row.license_no,
      name: row.name,
      address: row.address,
      district: row.district,
      region: row.region,
      lat: row.lat,
      lng: row.lng,
      category_id: (row.category && categoryIds.get(row.category)) ?? null,
      business_status: row.business_status,
    }
  }

  let cols: Columns | null = null
  for await (const record of readCsvRecords(file)) {
    if (!cols) {
      cols = resolveColumns(record)
      continue
    }
    stats.rows += 1
    if (stats.rows % 100_000 === 0) console.error(`… ${stats.rows.toLocaleString("ko-KR")}줄`)

    const result = toPublicRow(record, cols)
    if (!result.ok) {
      skipped.set(result.reason, (skipped.get(result.reason) ?? 0) + 1)
      continue
    }
    const row = result.row
    if (only && !row.address.startsWith(only)) {
      stats.filtered += 1
      continue
    }
    if (row.business_status === "open") {
      stats.open += 1
      if (!row.category) {
        stats.noCategory += 1
        unknownTypes.set(row.business_type || "(빈 칸)", (unknownTypes.get(row.business_type || "(빈 칸)") ?? 0) + 1)
      }
    } else {
      stats.closed += 1
    }
    if (row.lat === null) stats.noCoords += 1

    // 분류가 없거나 폐업인 줄도 보낸다: 예전에 넣은 가게라면 폐업·주소 변경을 반영해야 한다 (새로 넣지는 않는다)
    batch.push(toRpcRow(row))
    if (batch.length >= IMPORT_BATCH_SIZE) await flush()
  }
  await flush()
  if (!cols) throw new Error("CSV가 비어 있습니다.")

  const n = (v: number) => v.toLocaleString("ko-KR")
  const lines = [
    `읽은 줄: ${n(stats.rows)}`,
    `  영업 중: ${n(stats.open)} (그중 업태를 분류에 못 맞춰 넣지 않을 가게: ${n(stats.noCategory)})`,
    `  폐업 등: ${n(stats.closed)} (새로 넣지 않고, 이미 있으면 폐업으로 바꾼다)`,
    `  좌표 없음: ${n(stats.noCoords)} (지도 대신 주소 검색 링크)`,
  ]
  if (only) lines.push(`  다른 지역이라 뺌 (--only ${only}): ${n(stats.filtered)}`)
  for (const [reason, count] of skipped) lines.push(`  건너뜀 · ${SKIP_LABEL[reason]}: ${n(count)}`)
  if (unknownTypes.size > 0) {
    const top = [...unknownTypes].sort((a, b) => b[1] - a[1]).slice(0, 10)
    lines.push(`넣지 않은 업태 (많은 순, src/config/public-data.ts 에서 더할 수 있음): ${top.map(([t, c]) => `${t} ${n(c)}`).join(", ")}`)
  }
  lines.push(dryRun ? "--dry-run: DB에는 아무것도 쓰지 않았습니다." : `새로 넣은 가게: ${n(stats.inserted)}, 고친 가게: ${n(stats.updated)}`)
  if (only && stats.filtered > 0 && stats.open + stats.closed === 0) {
    lines.push(`주의: '${only}'로 시작하는 주소가 하나도 없습니다. 주소는 보통 '서울특별시 …'처럼 시작합니다.`)
  }
  console.log(lines.join("\n"))
}

function connect(yes: boolean) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.SUPABASE_SECRET_KEY
  if (!url || !key) throw new Error("NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SECRET_KEY 가 필요합니다 (.env.local).")
  const host = new URL(url).hostname
  if (host !== "127.0.0.1" && host !== "localhost" && !yes) {
    throw new Error(`운영 DB(${host})에 넣으려면 --yes 를 붙이세요. 먼저 --dry-run 으로 숫자를 확인하세요.`)
  }
  return createClient<Database>(url, key, { auth: { persistSession: false, autoRefreshToken: false } })
}

async function loadCategories(db: NonNullable<ReturnType<typeof connect>>) {
  const { data, error } = await db.from("categories").select("id, name")
  if (error) throw new Error(`분류를 읽지 못했습니다: ${error.message}`)
  const ids = new Map(data.map((c) => [c.name, c.id]))
  const missing = [...new Set(Object.values(BUSINESS_TYPE_CATEGORY))].filter((name) => !ids.has(name))
  if (missing.length > 0) throw new Error(`DB에 없는 분류: ${missing.join(", ")} (src/config/public-data.ts 를 고치세요)`)
  return ids
}

main().catch((e: unknown) => {
  console.error(e instanceof Error ? e.message : e)
  process.exit(1)
})
