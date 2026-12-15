"use client"

import Link from "next/link"
import { useActionState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { PRICE_BANDS } from "@/config/rating"
import { orFailed } from "@/lib/action-error"
import type { Category } from "@/lib/data"
import { cn } from "@/lib/utils"
import { restaurantPath } from "@/lib/url"
import { addRestaurant, type AddState } from "./actions"

type Group = { top: Category; children: Category[] }
type FormState = (Exclude<AddState, null> & { values: Values }) | null
type Values = Partial<Record<"name" | "address" | "categoryId" | "priceBand" | "branchOf", string>>

export function AddForm({ groups }: { groups: Group[] }) {
  // React는 액션이 끝나면 폼을 비운다. 고칠 때 다시 적지 않도록 보낸 값을 상태에 남겨 기본값으로 쓴다.
  const [state, formAction, pending] = useActionState<FormState, FormData>(async (_prev, fd) => {
    const values = Object.fromEntries([...fd.entries()].map(([k, v]) => [k, String(v)])) as Values
    // 성공하면 새 가게 화면으로 이동한다
    const result = await orFailed(() => addRestaurant(null, fd), {
      lost: "연결이 끊겨 등록됐는지 확인하지 못했어요. 다시 누르면 같은 가게가 이미 있는지부터 확인합니다.",
      failed: "등록하지 못했어요. 잠시 뒤 다시 등록해 주세요.",
    })
    return result ? { ...result, values } : null
  }, null)
  const last: Values = state?.values ?? {}
  const field = state && "field" in state ? state.field : undefined
  const error = state && "error" in state ? state.error : undefined
  const duplicates = state && "duplicates" in state ? state.duplicates : null
  const fields = state && "fields" in state ? state.fields : undefined
  const fieldError = (key: NonNullable<typeof field>) => fields?.[key] ?? (field === key ? error : undefined)

  // 틀린 칸이 있으면 첫 칸으로 커서를 옮긴다 (가격대는 첫 단추)
  useEffect(() => {
    if (!field) return
    const el = field === "priceBand" ? document.querySelector<HTMLElement>('input[name="priceBand"]') : document.getElementById(field)
    el?.focus({ focusVisible: true } as FocusOptions) // 단추는 마우스로 누른 뒤에도 초점 테두리가 보이게
  }, [state, field])

  return (
    <form action={formAction} className="mt-6 space-y-5" noValidate>

      <Field id="name" label="가게 이름" error={fieldError("name")}>
        <Input
          id="name"
          name="name"
          required
          maxLength={60}
          autoComplete="off"
          defaultValue={last.name}
          key={`name-${last.name}`}
          placeholder="예: 연희동 손만두"
          aria-invalid={Boolean(fieldError("name")) || undefined}
          aria-describedby={fieldError("name") ? "name-error" : undefined}
          className="h-12 text-base"
        />
      </Field>

      <Field
        id="address"
        label="주소"
        hint="시·군·구부터 적어 주세요. 도로명이면 뒤에 (동 이름)을 붙이면 좋습니다."
        error={fieldError("address")}
      >
        <Input
          id="address"
          name="address"
          required
          maxLength={200}
          autoComplete="off"
          defaultValue={last.address}
          key={`address-${last.address}`}
          placeholder="예: 서울 서대문구 연희동 1-1"
          aria-invalid={Boolean(fieldError("address")) || undefined}
          aria-describedby={fieldError("address") ? "address-error" : undefined}
          className="h-12 text-base"
        />
      </Field>

      <Field id="categoryId" label="음식 분류" error={fieldError("categoryId")}>
        <select
          id="categoryId"
          name="categoryId"
          required
          defaultValue={last.categoryId ?? ""}
          key={`cat-${last.categoryId}`}
          aria-invalid={Boolean(fieldError("categoryId")) || undefined}
          aria-describedby={fieldError("categoryId") ? "categoryId-error" : undefined}
          className="h-12 w-full rounded-lg border border-input bg-background px-3 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 aria-invalid:border-destructive"
        >
          <option value="" disabled>
            골라 주세요
          </option>
          {groups.map((g) => (
            <optgroup key={g.top.id} label={g.top.name}>
              {g.children.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
              <option value={g.top.id}>{g.top.name} 기타</option>
            </optgroup>
          ))}
        </select>
      </Field>

      <fieldset>
        <legend className="text-[15px] font-semibold">1인 가격대</legend>
        <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
          {PRICE_BANDS.map((b) => (
            <label key={b.value} className="relative">
              <input
                type="radio"
                name="priceBand"
                value={b.value}
                required
                defaultChecked={last.priceBand === String(b.value)}
                aria-describedby={fieldError("priceBand") ? "priceBand-error" : undefined}
                className="peer sr-only"
              />
              <span
                className={cn(
                  "flex h-11 cursor-pointer items-center justify-center rounded-lg border text-[15px] transition-colors select-none",
                  "peer-focus-visible:ring-3 peer-focus-visible:ring-ring/50 hover:bg-muted active:translate-y-px",
                  "peer-checked:border-foreground peer-checked:bg-foreground peer-checked:text-background peer-checked:keycap",
                )}
              >
                {b.label}
              </span>
            </label>
          ))}
        </div>
        {fieldError("priceBand") ? (
          <p id="priceBand-error" className="mt-1.5 text-sm font-medium text-destructive">
            {fieldError("priceBand")}
          </p>
        ) : null}
      </fieldset>

      <Field id="branchOf" label="프랜차이즈 브랜드 (지점이면)" hint="예: ○○국밥. 평가는 이 지점만 따로 받습니다.">
        <Input
          id="branchOf"
          name="branchOf"
          maxLength={60}
          autoComplete="off"
          defaultValue={last.branchOf}
          key={`branch-${last.branchOf}`}
          className="h-12 text-base"
        />
      </Field>

      {error && !field ? (
        <p role="alert" className="text-sm font-medium text-destructive">
          {error}
        </p>
      ) : null}

      {duplicates ? (
        <div role="alert" className="rounded-xl border border-foreground/30 p-4">
          <p className="text-[15px] font-semibold">같은 동네에 비슷한 이름의 가게가 있습니다</p>
          <p className="mt-0.5 text-sm text-muted-foreground">같은 가게라면 새로 등록하지 말고 그 가게에 평가를 남겨 주세요.</p>
          <ul className="mt-3 space-y-1">
            {duplicates.map((d) => (
              <li key={d.id}>
                <Link
                  href={restaurantPath(d.slug)}
                  className="inline-flex min-h-11 flex-col justify-center rounded-md underline-offset-4 hover:underline focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
                >
                  <span className="font-medium">{d.name}</span>
                  <span className="text-sm text-muted-foreground">{d.address}</span>
                </Link>
              </li>
            ))}
          </ul>
          <Button
            type="submit"
            variant="outline"
            size="touch"
            className="mt-3 w-full"
            disabled={pending}
            name="force"
            value="1"
          >
            다른 가게예요. 그래도 등록하기
          </Button>
        </div>
      ) : null}

      <Button type="submit" size="cta" className="w-full" disabled={pending}>
        {pending ? "확인하는 중…" : "가게 등록하기"}
      </Button>
    </form>
  )
}

function Field({
  id,
  label,
  hint,
  error,
  children,
}: {
  id: string
  label: string
  hint?: string
  error?: string
  children: React.ReactNode
}) {
  return (
    <div>
      <label htmlFor={id} className="text-[15px] font-semibold">
        {label}
      </label>
      {hint ? <p className="text-sm text-muted-foreground">{hint}</p> : null}
      <div className="mt-2">{children}</div>
      {error ? (
        // 칸별 문구는 알림(alert)으로 한꺼번에 읽히지 않게 두고, 칸이 aria-describedby로 가리킨다 (첫 칸으로 커서가 간다)
        <p id={`${id}-error`} className="mt-1.5 text-sm font-medium text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  )
}
