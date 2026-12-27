"use server"

import { redirect } from "next/navigation"
import { z } from "zod"
import { ADDRESS_MAX, ADDRESS_MIN, NAME_MAX } from "@/config/rating"
import { getUserId } from "@/lib/auth"
import { franchiseName } from "@/lib/franchise"
import type { Msg } from "@/lib/i18n/core"
import { getI18n } from "@/lib/i18n/server"
import { parseAddress } from "@/lib/rating/address"
import { findDuplicates } from "@/lib/rating/duplicate"
import { overLimit } from "@/lib/rate-limit"
import { createAdminClient } from "@/lib/supabase/admin"
import { restaurantPath } from "@/lib/url"

// 화면에 놓인 순서. 처음 틀린 칸을 이 순서로 고른다.
const ADD_FIELDS = ["franchise", "name", "branchName", "address", "categoryId", "priceBand"] as const
type AddField = (typeof ADD_FIELDS)[number]
const isAddField = (key: unknown): key is AddField => ADD_FIELDS.includes(key as AddField)

/** field: 처음 틀린 칸 (커서를 옮길 곳). fields: 틀린 칸 전부와 그 칸의 문구, 한 번에 다 보여 준다. */
export type AddState =
  | { ok: false; error: string; field?: AddField; fields?: Partial<Record<AddField, string>> }
  | { ok: false; duplicates: { id: number; name: string; slug: string; address: string }[] }
  | null

const BRANCH_MAX = 30
const PICK_CATEGORY: Msg = "음식 분류를 골라 주세요."
const PICK_PRICE: Msg = "가격대를 골라 주세요."

const schema = z.object({
  franchise: z.enum(["no", "yes"], { error: "프랜차이즈 가게인지 골라 주세요." satisfies Msg }),
  name: z.string().trim().min(1, "가게 이름을 적어 주세요." satisfies Msg).max(NAME_MAX, `가게 이름은 ${NAME_MAX}자까지 쓸 수 있어요.` as const satisfies Msg),
  address: z
    .string()
    .trim()
    .min(ADDRESS_MIN, "주소를 시·군·구부터 적어 주세요. 예: 서울 마포구 망원동 412-3" satisfies Msg)
    .max(ADDRESS_MAX, `주소는 ${ADDRESS_MAX}자까지 쓸 수 있어요.` as const satisfies Msg),
  categoryId: z.coerce.number({ error: PICK_CATEGORY }).int().positive(PICK_CATEGORY),
  priceBand: z.coerce.number({ error: PICK_PRICE }).int().min(1, PICK_PRICE).max(5, PICK_PRICE),
  branchName: z.string().trim().max(BRANCH_MAX, `지점 이름은 ${BRANCH_MAX}자까지 쓸 수 있어요.` as const satisfies Msg),
  force: z.literal("1").optional(),
})

export async function addRestaurant(_prev: AddState, fd: FormData): Promise<AddState> {
  const [userId, { t, tx, name: toName }] = await Promise.all([getUserId(), getI18n()])
  if (!userId) return { ok: false, error: t("로그인이 풀렸어요. 다시 로그인한 뒤 등록해 주세요.") }

  const parsed = schema.safeParse({
    franchise: fd.get("franchise") ?? undefined,
    name: fd.get("name") ?? "",
    address: fd.get("address") ?? "",
    categoryId: fd.get("categoryId") || undefined,
    priceBand: fd.get("priceBand") || undefined,
    branchName: fd.get("branchName") ?? "",
    force: fd.get("force") || undefined,
  })
  const fields: Partial<Record<AddField, string>> = {}
  for (const issue of parsed.error?.issues ?? []) {
    const key = issue.path[0]
    if (isAddField(key)) fields[key] ??= tx(issue.message)
  }
  // 프랜차이즈면 지점 이름이 꼭 있어야 한다. 다른 칸이 틀렸어도 한 번에 같이 보여 준다.
  if (fd.get("franchise") === "yes" && !String(fd.get("branchName") ?? "").trim()) {
    fields.branchName ??= t("지점 이름을 적어 주세요. 예: 망원점")
  }
  const field = ADD_FIELDS.find((key) => fields[key])
  if (!parsed.success || field) {
    return {
      ok: false,
      error: (field && fields[field]) ?? tx(parsed.error?.issues[0]?.message ?? "입력한 내용을 확인해 주세요."),
      field,
      fields,
    }
  }
  const input = parsed.data
  // 프랜차이즈 지점은 "브랜드 지점"을 가게 이름으로, 브랜드는 따로 남긴다 (평가는 지점 단위, SPEC §11)
  const { brand, name } = input.franchise === "yes" ? franchiseName(input.name, input.branchName) : { brand: null, name: input.name }
  if (name.length > NAME_MAX) {
    return { ok: false, field: "name", error: t(`브랜드와 지점 이름을 합쳐 ${NAME_MAX}자까지 쓸 수 있어요.` as const) }
  }
  const place = parseAddress(input.address)
  if (!place) {
    return {
      ok: false,
      field: "address",
      error: t("주소에서 시·군·구를 찾지 못했어요. '서울 마포구 망원동 412-3'처럼 시·군·구까지 적어 주세요."),
    }
  }

  const admin = createAdminClient()
  const limited = await overLimit(admin, "restaurant", userId)
  if (limited) return { ok: false, error: t(limited) }

  // 중복 검사: 같은 시·군·구에서 띄어쓰기·괄호를 무시하고 이름이 비슷한 가게 (SPEC §7-1, §8).
  // 공공데이터로 구 하나에 가게가 수천 곳이라, DB가 이름 글자가 겹치는 후보만 골라 주고 여기서 유사도로 거른다.
  // shortcut: 사용자 등록 가게에는 좌표가 없어서 "가까운 위치"를 같은 시·군·구로 대신한다.
  if (!input.force) {
    const { data: nearby, error } = await admin.rpc("duplicate_candidates", {
      p_district: place.district,
      p_name: name,
      p_limit: 200,
    })
    if (error) {
      console.error("addRestaurant nearby", error)
      return { ok: false, error: t("등록하지 못했어요. 잠시 뒤 다시 눌러 주세요.") }
    }
    const duplicates = findDuplicates(name, nearby).slice(0, 5)
    if (duplicates.length) return { ok: false, duplicates: duplicates.map((d) => ({ ...d, name: toName(d.name) })) }
  }

  const { data, error } = await admin
    .from("restaurants")
    .insert({
      name,
      address: input.address,
      district: place.district,
      region: place.region,
      category_id: input.categoryId,
      price_band: input.priceBand,
      branch_of: brand,
      created_by: userId,
    })
    .select("slug")
    .single()
  if (error) {
    if (error.code === "23503") return { ok: false, field: "categoryId", error: t("음식 분류를 다시 골라 주세요.") }
    console.error("addRestaurant insert", error)
    return { ok: false, error: t("등록하지 못했어요. 잠시 뒤 다시 눌러 주세요.") }
  }
  redirect(restaurantPath(data.slug))
}
