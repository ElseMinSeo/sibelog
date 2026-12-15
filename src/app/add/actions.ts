"use server"

import { redirect } from "next/navigation"
import { z } from "zod"
import { ADDRESS_MAX, ADDRESS_MIN, NAME_MAX } from "@/config/rating"
import { getUserId } from "@/lib/auth"
import { parseAddress } from "@/lib/rating/address"
import { findDuplicates } from "@/lib/rating/duplicate"
import { overLimit } from "@/lib/rate-limit"
import { createAdminClient } from "@/lib/supabase/admin"
import { restaurantPath } from "@/lib/url"

const ADD_FIELDS = ["name", "address", "categoryId", "priceBand"] as const
type AddField = (typeof ADD_FIELDS)[number]
const isAddField = (key: unknown): key is AddField => ADD_FIELDS.includes(key as AddField)

/** field: 처음 틀린 칸 (커서를 옮길 곳). fields: 틀린 칸 전부와 그 칸의 문구, 한 번에 다 보여 준다. */
export type AddState =
  | { ok: false; error: string; field?: AddField; fields?: Partial<Record<AddField, string>> }
  | { ok: false; duplicates: { id: number; name: string; slug: string; address: string }[] }
  | null

const schema = z.object({
  name: z.string().trim().min(1, "가게 이름을 적어 주세요.").max(NAME_MAX, `가게 이름은 ${NAME_MAX}자까지 쓸 수 있어요.`),
  address: z
    .string()
    .trim()
    .min(ADDRESS_MIN, "주소를 시·군·구부터 적어 주세요. 예: 서울 마포구 망원동 412-3")
    .max(ADDRESS_MAX, `주소는 ${ADDRESS_MAX}자까지 쓸 수 있어요.`),
  categoryId: z.coerce.number({ error: "음식 분류를 골라 주세요." }).int().positive("음식 분류를 골라 주세요."),
  priceBand: z.coerce.number({ error: "가격대를 골라 주세요." }).int().min(1, "가격대를 골라 주세요.").max(5, "가격대를 골라 주세요."),
  branchOf: z
    .string()
    .trim()
    .max(60, "브랜드 이름은 60자까지 쓸 수 있어요.")
    .transform((v) => v || null),
  force: z.literal("1").optional(),
})

export async function addRestaurant(_prev: AddState, fd: FormData): Promise<AddState> {
  const userId = await getUserId()
  if (!userId) return { ok: false, error: "로그인이 풀렸어요. 다시 로그인한 뒤 등록해 주세요." }

  const parsed = schema.safeParse({
    name: fd.get("name") ?? "",
    address: fd.get("address") ?? "",
    categoryId: fd.get("categoryId") || undefined,
    priceBand: fd.get("priceBand") || undefined,
    branchOf: fd.get("branchOf") ?? "",
    force: fd.get("force") || undefined,
  })
  if (!parsed.success) {
    // 화면에 문구 자리가 있는 네 칸만 칸별로 돌려준다. 그 밖의 칸(브랜드 길이 등)은 아래 공통 문구로 보인다.
    const fields: Partial<Record<AddField, string>> = {}
    for (const issue of parsed.error.issues) {
      const key = issue.path[0]
      if (isAddField(key)) fields[key] ??= issue.message
    }
    const first = parsed.error.issues[0]
    const firstKey = first?.path[0]
    return {
      ok: false,
      error: first?.message ?? "입력한 내용을 확인해 주세요.",
      field: isAddField(firstKey) ? firstKey : undefined,
      fields,
    }
  }
  const input = parsed.data
  const place = parseAddress(input.address)
  if (!place) {
    return {
      ok: false,
      field: "address",
      error: "주소에서 시·군·구를 찾지 못했어요. '서울 마포구 망원동 412-3'처럼 시·군·구까지 적어 주세요.",
    }
  }

  const admin = createAdminClient()
  const limited = await overLimit(admin, "restaurant", userId)
  if (limited) return { ok: false, error: limited }

  // 중복 검사: 같은 시·군·구에서 띄어쓰기·괄호를 무시하고 이름이 비슷한 가게 (SPEC §7-1, §8).
  // 공공데이터로 구 하나에 가게가 수천 곳이라, DB가 이름 글자가 겹치는 후보만 골라 주고 여기서 유사도로 거른다.
  // shortcut: 사용자 등록 가게에는 좌표가 없어서 "가까운 위치"를 같은 시·군·구로 대신한다.
  if (!input.force) {
    const { data: nearby, error } = await admin.rpc("duplicate_candidates", {
      p_district: place.district,
      p_name: input.name,
      p_limit: 200,
    })
    if (error) {
      console.error("addRestaurant nearby", error)
      return { ok: false, error: "등록하지 못했어요. 잠시 뒤 다시 눌러 주세요." }
    }
    const duplicates = findDuplicates(input.name, nearby).slice(0, 5)
    if (duplicates.length) return { ok: false, duplicates }
  }

  const { data, error } = await admin
    .from("restaurants")
    .insert({
      name: input.name,
      address: input.address,
      district: place.district,
      region: place.region,
      category_id: input.categoryId,
      price_band: input.priceBand,
      branch_of: input.branchOf,
      created_by: userId,
    })
    .select("slug")
    .single()
  if (error) {
    if (error.code === "23503") return { ok: false, field: "categoryId", error: "음식 분류를 다시 골라 주세요." }
    console.error("addRestaurant insert", error)
    return { ok: false, error: "등록하지 못했어요. 잠시 뒤 다시 눌러 주세요." }
  }
  redirect(restaurantPath(data.slug))
}
