import type { Metadata } from "next"
import { requireUserId } from "@/lib/auth"
import { getCategories } from "@/lib/data"
import { AddForm } from "./add-form"

export const metadata: Metadata = { title: "가게 등록", robots: { index: false } }

export default async function AddPage() {
  await requireUserId("/add")
  const categories = await getCategories()
  const groups = categories
    .filter((c) => c.parent_id === null)
    .map((top) => ({ top, children: categories.filter((c) => c.parent_id === top.id) }))

  return (
    <div className="mx-auto max-w-lg px-4 pt-6 pb-16">
      <h1 className="text-2xl font-bold tracking-tight">가게 등록</h1>
      <p className="mt-1 text-[15px] text-muted-foreground">
        같은 가게가 이미 있는지 먼저 확인합니다. 프랜차이즈는 지점 하나를 한 가게로 등록해 주세요.
      </p>
      <AddForm groups={groups} />
    </div>
  )
}
