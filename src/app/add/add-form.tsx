"use client"

import Link from "next/link"
import { useActionState, useEffect, useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { PRICE_BANDS } from "@/config/rating"
import { orFailed } from "@/lib/action-error"
import type { Category } from "@/lib/data"
import { useI18n } from "@/lib/i18n/client"
import { cn } from "@/lib/utils"
import { restaurantPath } from "@/lib/url"
import { addRestaurant, type AddState } from "./actions"

type Group = { top: Category; children: Category[] }
type FormState = (Exclude<AddState, null> & { values: Values }) | null
type Values = Partial<Record<"franchise" | "name" | "branchName" | "address" | "categoryId" | "priceBand", string>>

export function AddForm({ groups }: { groups: Group[] }) {
  const { t, tx } = useI18n()
  // React는 액션이 끝나면 폼을 비운다. 고칠 때 다시 적지 않도록 보낸 값을 상태에 남겨 기본값으로 쓴다.
  const [state, formAction, pending] = useActionState<FormState, FormData>(async (_prev, fd) => {
    const values = Object.fromEntries([...fd.entries()].map(([k, v]) => [k, String(v)])) as Values
    // 성공하면 새 가게 화면으로 이동한다
    const result = await orFailed(t, () => addRestaurant(null, fd), {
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
  // 프랜차이즈를 고르면 이름 칸이 브랜드 칸이 되고, 지점 이름 칸이 나온다
  const [franchise, setFranchise] = useState(last.franchise)

  // 틀린 칸이 있으면 첫 칸으로 커서를 옮긴다 (단추 묶음은 첫 단추)
  useEffect(() => {
    if (!field) return
    const el =
      field === "priceBand" || field === "franchise"
        ? document.querySelector<HTMLElement>(`input[name="${field}"]`)
        : document.getElementById(field)
    el?.focus({ focusVisible: true } as FocusOptions) // 단추는 마우스로 누른 뒤에도 초점 테두리가 보이게
  }, [state, field])

  return (
    <form action={formAction} className="mt-6 space-y-5" noValidate>
      <Choices
        name="franchise"
        legend={t("프랜차이즈 가게인가요?")}
        options={[
          { value: "no", label: t("아니요") },
          { value: "yes", label: t("예, 지점이에요") },
        ]}
        defaultValue={last.franchise}
        onChange={setFranchise}
        error={fieldError("franchise")}
        className="grid-cols-2"
      />

      <Field
        id="name"
        label={t(franchise === "yes" ? "브랜드 이름" : "가게 이름")}
        hint={franchise === "yes" ? t("지점은 빼고 적어 주세요.") : undefined}
        error={fieldError("name")}
      >
        <Input
          id="name"
          name="name"
          required
          maxLength={60}
          autoComplete="off"
          defaultValue={last.name}
          key={`name-${last.name}`}
          placeholder={t(franchise === "yes" ? "예: 교촌치킨" : "예: 연희동 손만두")}
          aria-invalid={Boolean(fieldError("name")) || undefined}
          aria-describedby={fieldError("name") ? "name-error" : undefined}
          className="h-12 text-base"
        />
      </Field>

      {franchise === "yes" ? (
        <Field id="branchName" label={t("지점 이름")} hint={t("평가는 이 지점만 따로 받습니다.")} error={fieldError("branchName")}>
          <Input
            id="branchName"
            name="branchName"
            required
            maxLength={30}
            autoComplete="off"
            defaultValue={last.branchName}
            key={`branchName-${last.branchName}`}
            placeholder={t("예: 망원점")}
            aria-invalid={Boolean(fieldError("branchName")) || undefined}
            aria-describedby={fieldError("branchName") ? "branchName-error" : undefined}
            className="h-12 text-base"
          />
        </Field>
      ) : null}

      <Field
        id="address"
        label={t("주소")}
        hint={t("시·군·구부터 적어 주세요. 도로명이면 뒤에 (동 이름)을 붙이면 좋습니다.")}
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
          placeholder={t("예: 서울 서대문구 연희동 1-1")}
          aria-invalid={Boolean(fieldError("address")) || undefined}
          aria-describedby={fieldError("address") ? "address-error" : undefined}
          className="h-12 text-base"
        />
      </Field>

      <Field id="categoryId" label={t("음식 분류")} error={fieldError("categoryId")}>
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
            {t("골라 주세요")}
          </option>
          {groups.map((g) => (
            <optgroup key={g.top.id} label={tx(g.top.name)}>
              {g.children.map((c) => (
                <option key={c.id} value={c.id}>
                  {tx(c.name)}
                </option>
              ))}
              <option value={g.top.id}>{t("{name} 기타", { name: tx(g.top.name) })}</option>
            </optgroup>
          ))}
        </select>
      </Field>

      <Choices
        name="priceBand"
        legend={t("1인 가격대")}
        options={PRICE_BANDS.map((b) => ({ value: String(b.value), label: t(b.label) }))}
        defaultValue={last.priceBand}
        error={fieldError("priceBand")}
        className="grid-cols-2 sm:grid-cols-3"
      />

      {error && !field ? (
        <p role="alert" className="text-sm font-medium text-destructive">
          {error}
        </p>
      ) : null}

      {duplicates ? (
        <div role="alert" className="rounded-xl border border-foreground/30 p-4">
          <p className="text-[15px] font-semibold">{t("같은 동네에 비슷한 이름의 가게가 있습니다")}</p>
          <p className="mt-0.5 text-sm text-muted-foreground">{t("같은 가게라면 새로 등록하지 말고 그 가게에 평가를 남겨 주세요.")}</p>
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
            {t("다른 가게예요. 그래도 등록하기")}
          </Button>
        </div>
      ) : null}

      <Button type="submit" size="cta" className="w-full" disabled={pending}>
        {t(pending ? "확인하는 중…" : "가게 등록하기")}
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

/** 하나만 고르는 단추 묶음 (프랜차이즈, 가격대). 고른 단추는 키캡 모양. */
function Choices({
  name,
  legend,
  options,
  defaultValue,
  onChange,
  error,
  className,
}: {
  name: string
  legend: string
  options: { value: string; label: string }[]
  defaultValue?: string
  onChange?: (value: string) => void
  error?: string
  className?: string
}) {
  return (
    <fieldset>
      <legend className="text-[15px] font-semibold">{legend}</legend>
      <div className={cn("mt-2 grid gap-2", className)}>
        {options.map((o) => (
          <label key={o.value} className="relative">
            <input
              type="radio"
              name={name}
              value={o.value}
              required
              defaultChecked={defaultValue === o.value}
              onChange={onChange ? () => onChange(o.value) : undefined}
              aria-describedby={error ? `${name}-error` : undefined}
              className="peer sr-only"
            />
            <span
              className={cn(
                "flex h-11 cursor-pointer items-center justify-center rounded-lg border text-[15px] transition-colors select-none",
                "peer-focus-visible:ring-3 peer-focus-visible:ring-ring/50 hover:bg-muted active:translate-y-px",
                "peer-checked:border-foreground peer-checked:bg-foreground peer-checked:text-background peer-checked:keycap",
              )}
            >
              {o.label}
            </span>
          </label>
        ))}
      </div>
      {error ? (
        <p id={`${name}-error`} className="mt-1.5 text-sm font-medium text-destructive">
          {error}
        </p>
      ) : null}
    </fieldset>
  )
}
