"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { useActionState, useEffect, useState, useTransition } from "react"
import { Check, ChevronDownIcon } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible"
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Textarea } from "@/components/ui/textarea"
import { COMMENT_MAX, MAX_TAGS, SCORE_SCHEDULE, VALUE_LABELS } from "@/config/rating"
import { scoreLabel } from "@/lib/rating/format"
import { hasRequiredReason, requiredReasonPolarity } from "@/lib/rating/review"
import type { Tag } from "@/lib/rating/tags"
import { cn } from "@/lib/utils"
import { orFailed, submitKeepingInput } from "@/lib/action-error"
import { useI18n } from "@/lib/i18n/client"
import type { Msg } from "@/lib/i18n/core"
import { answerPair, type PairQuestion, saveReview, startReview, type SaveReviewState } from "./actions"

export type ReviewSheetProps = {
  restaurant: { id: number; name: string; path: string }
  tags: { taste: Tag[]; other: Tag[]; reasons: { negative: Tag[]; positive: Tag[] } }
  myReview: {
    taste_score: number
    value_score: number | null
    revisit_intent: boolean | null
    comment: string | null
    tagIds: number[]
  } | null
  loggedIn: boolean
  /** /r/[slug]/review 주소로 들어오면 처음부터 열려 있다 (로그인 뒤 돌아온 경우 등) */
  defaultOpen: boolean
}

export function ReviewSheet({ restaurant, tags, myReview, loggedIn, defaultOpen }: ReviewSheetProps) {
  const router = useRouter()
  const { t } = useI18n()
  const [open, setOpen] = useState(defaultOpen)
  // 저장 문구는 저장한 순간에 정한다. 저장 뒤 새로 고침하면 myReview가 생겨 "고쳤어요"로 바뀌기 때문
  const [pair, setPair] = useState<{ q: PairQuestion; saved: string } | null>(null)
  const label = t(myReview ? "내 평가 고치기" : "평가 남기기")

  if (!loggedIn) {
    // 로그인은 이 버튼을 누른 순간에만 (SPEC §7). 끝나면 평가 화면으로 돌아온다.
    const href = `/login?next=${encodeURIComponent(`${restaurant.path}/review`)}`
    return <Triggers label={label} render={(props) => <Link href={href} {...props} />} />
  }

  function onOpenChange(next: boolean) {
    setOpen(next)
    if (!next) setPair(null)
    if (!next && defaultOpen) router.replace(restaurant.path, { scroll: false })
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <Triggers label={label} render={(props) => <DialogTrigger {...props} />} />
      <DialogContent
        // 열릴 때 첫 점수 버튼에 초점이 가면 "0"이 골라진 것처럼 보인다. 시트 자체에 초점을 둔다.
        onOpenAutoFocus={(e) => {
          e.preventDefault()
          ;(e.currentTarget as HTMLElement | null)?.focus()
        }}
        className={cn(
          "flex max-h-[92dvh] flex-col gap-0 p-0 motion-reduce:animate-none max-md:h-[92dvh] md:max-w-lg",
          // 휴대폰: 아래에서 올라오는 시트, 데스크톱: 화면 가운데 창 (SPEC §8)
          "max-md:top-auto max-md:bottom-0 max-md:left-0 max-md:max-w-none max-md:translate-x-0 max-md:translate-y-0 max-md:rounded-b-none max-md:data-open:slide-in-from-bottom-8",
        )}
      >
        {!open ? null : pair ? (
          <PairStep pair={pair.q} saved={pair.saved} onDone={() => onOpenChange(false)} />
        ) : (
          <ReviewForm
            restaurant={restaurant}
            tags={tags}
            myReview={myReview}
            onSaved={(next) => {
              router.refresh()
              const saved = t(myReview ? "평가를 고쳤어요." : "평가를 저장했어요.")
              // 짝 비교를 물을 때는 같은 시트에서 저장 확인과 질문을 함께 보인다 (TIERS.md §6-3)
              if (next) return setPair({ q: next, saved })
              toast.success(saved, { description: t("가게 점수는 {when}에 새로 계산해요.", { when: t(SCORE_SCHEDULE) }) })
              onOpenChange(false)
            }}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}

type TriggerProps = { className: string; children: React.ReactNode }

/** 휴대폰은 화면 아래 고정 버튼 (엄지 닿는 곳), 데스크톱은 점수 옆 버튼. */
function Triggers({ label, render }: { label: string; render: (p: TriggerProps) => React.ReactNode }) {
  const base =
    "inline-flex h-12 w-full items-center justify-center keycap rounded-lg bg-primary px-5 text-base font-semibold text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none active:translate-y-px"
  return (
    <>
      <div className="mt-5 hidden md:block">{render({ className: base, children: label })}</div>
      <div data-review-bar className="fixed inset-x-0 bottom-0 z-40 border-t bg-background px-[max(1rem,env(safe-area-inset-left))] pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] md:hidden">
        {render({ className: base, children: label })}
      </div>
    </>
  )
}

function ReviewForm({
  restaurant,
  tags,
  myReview,
  onSaved,
}: Omit<ReviewSheetProps, "loggedIn" | "defaultOpen"> & { onSaved: (pair: PairQuestion | null) => void }) {
  const { t, tx } = useI18n()
  const [state, formAction, saving] = useActionState<SaveReviewState, FormData>(async (prev, fd) => {
    // 같은 가게 평가는 한 사람에 하나라 다시 저장해도 겹치지 않는다
    const result = await orFailed(t, () => saveReview(prev, fd), {
      lost: "연결이 끊겨 저장됐는지 확인하지 못했어요. 연결을 확인하고 다시 저장해 주세요.",
      failed: "저장하지 못했어요. 잠시 뒤 다시 저장해 주세요.",
    })
    if (result?.ok) onSaved(result.pair)
    return result
  }, null)
  const [token, setToken] = useState("")
  const [, startTokenTransition] = useTransition()
  const [score, setScore] = useState<number | null>(myReview?.taste_score ?? null)
  const [selected, setSelected] = useState<number[]>(myReview?.tagIds ?? [])
  const [comment, setComment] = useState(myReview?.comment ?? "")
  const hasOptional = Boolean(myReview && (myReview.value_score !== null || myReview.revisit_intent !== null || myReview.comment))
  const otherIds = new Set(tags.other.map((tag) => tag.id))
  const [moreOpen, setMoreOpen] = useState(hasOptional || selected.some((id) => otherIds.has(id)))

  // 시트를 연 시각을 서버에 기록한다 (체류 시간)
  useEffect(() => {
    // 받지 못해도 시트는 연다 (토큰 없이 저장한 평가는 점수에 들어가지 않는다. 연결이 끊긴 드문 경우라 그대로 둔다)
    startTokenTransition(async () => setToken((await startReview(restaurant.id).catch(() => null)) ?? ""))
  }, [restaurant.id])

  const need = score === null ? null : requiredReasonPolarity(score)
  const reasonTags = need ? tags.reasons[need] : []
  const reasonIds = new Set(reasonTags.map((tag) => tag.id))
  const allTags = [...tags.taste, ...tags.other]
  const selectedTags = allTags.filter((tag) => selected.includes(tag.id))
  const reasonOk = score !== null && hasRequiredReason(score, selectedTags)
  const full = selected.length >= MAX_TAGS

  function toggle(id: number) {
    setSelected((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : cur.length >= MAX_TAGS ? cur : [...cur, id]))
  }

  const chip = (tag: Tag) => (
    <TagChip key={tag.id} tag={tag} checked={selected.includes(tag.id)} disabled={full && !selected.includes(tag.id)} onToggle={toggle} />
  )

  return (
    <form onSubmit={submitKeepingInput(formAction)} className="flex min-h-0 flex-1 flex-col">
      <input type="hidden" name="restaurantId" value={restaurant.id} />
      <input type="hidden" name="dwellToken" value={token} />

      <div className="min-h-0 flex-1 overflow-y-auto px-5 pt-5 pb-4">
        <DialogTitle className="pr-8 text-lg font-bold">{restaurant.name}</DialogTitle>
        <DialogDescription className="mt-1 text-sm">{t("맛만 생각해서 골라 주세요. 서비스·분위기는 아래 태그로 따로 남깁니다.")}</DialogDescription>

        {/*
          점수 고르기가 곧 점수 읽는 법: 숫자와 뜻을 한 줄에 같이 보여 뜻을 읽고 고르게 한다 (점수 부풀리기를 막는 기준이 먼저 보이게).
          5→0 순서라 자주 쓰는 0~2점이 아래쪽, 폰에서 엄지가 닿는 쪽에 온다.
        */}
        <fieldset className="mt-5">
          <legend className="text-[15px] font-semibold">{t("맛 점수")}</legend>
          <div className="mt-2 grid gap-1.5">
            {[5, 4, 3, 2, 1, 0].map((s) => (
              <label key={s} className="relative">
                <input
                  type="radio"
                  name="tasteScore"
                  value={s}
                  required
                  checked={score === s}
                  onChange={() => setScore(s)}
                  className="peer sr-only"
                />
                <span
                  className={cn(
                    "flex h-12 cursor-pointer items-center gap-4 rounded-lg border px-4 transition-colors select-none",
                    "peer-focus-visible:ring-3 peer-focus-visible:ring-ring/50 hover:bg-muted active:translate-y-px",
                    "peer-checked:border-score peer-checked:bg-score peer-checked:text-score-foreground peer-checked:keycap",
                  )}
                >
                  <span className="w-4 shrink-0 text-xl font-bold tabular-nums">{s}</span>{" "}
                  <span className="text-[15px]">{tx(scoreLabel(s))}</span>
                </span>
              </label>
            ))}
          </div>
          <p aria-live="polite" className="sr-only">
            {score === null ? "" : t("{n}점: {label}", { n: score, label: tx(scoreLabel(score)) })}
          </p>
        </fieldset>

        {need ? (
          <fieldset className={cn("mt-3 rounded-xl border p-4", !reasonOk && "border-foreground/40")}>
            <legend className="px-1 text-[15px] font-semibold">{t("{score}점을 준 이유 (하나 이상)", { score: score! })}</legend>
            <p className="text-sm text-muted-foreground">
              {t(
                need === "negative"
                  ? "어디가 아쉬웠는지 골라 주세요. 고르면 저장할 수 있습니다."
                  : "무엇이 뛰어났는지 골라 주세요. 고르면 저장할 수 있습니다.",
              )}
            </p>
            <div className="mt-3 flex flex-wrap gap-2">{reasonTags.map(chip)}</div>
          </fieldset>
        ) : null}

        <fieldset className="mt-5">
          <legend className="text-[15px] font-semibold">
            {t("맛 태그")} <span className="font-normal text-muted-foreground">{t("(최대 {max}개, {n}개 고름)", { max: MAX_TAGS, n: selected.length })}</span>
          </legend>
          <div className="mt-2 flex flex-wrap gap-2">{tags.taste.filter((tag) => !reasonIds.has(tag.id)).map(chip)}</div>
        </fieldset>

        <Collapsible open={moreOpen} onOpenChange={setMoreOpen} className="mt-5 border-t pt-2">
          <CollapsibleTrigger className="flex h-11 w-full items-center justify-between rounded-md text-[15px] font-semibold hover:text-muted-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none">
            {t("더 남기기 (선택)")}
            <ChevronDownIcon aria-hidden className={cn("size-5 transition-transform motion-reduce:transition-none", moreOpen && "rotate-180")} />
          </CollapsibleTrigger>
          {/* 접혀 있어도 입력값이 저장되게 늘 그려 두고 숨기기만 한다 */}
          <CollapsibleContent forceMount className="space-y-5 pt-2 pb-1 data-closed:hidden">
            <fieldset>
              <legend className="text-sm font-medium">
                {t("맛 말고")} <span className="font-normal text-muted-foreground">{t("(점수에 안 들어갑니다)")}</span>
              </legend>
              <div className="mt-2 flex flex-wrap gap-2">{tags.other.map(chip)}</div>
            </fieldset>

            <OptionalRadios
              name="valueScore"
              legend={t("가격 대비 (0~5)")}
              options={[0, 1, 2, 3, 4, 5].map((v) => ({ value: String(v), label: String(v) }))}
              defaultValue={myReview?.value_score === null || myReview?.value_score === undefined ? "" : String(myReview.value_score)}
              hint={(v) =>
                v === "" ? `0 ${t(VALUE_LABELS[0])} ~ 5 ${t(VALUE_LABELS[5])}` : t("{n}점: {label}", { n: Number(v), label: t(VALUE_LABELS[Number(v)]) })
              }
            />

            <OptionalRadios
              name="revisitIntent"
              legend={t("다시 갈 생각이 있나요?")}
              options={[
                { value: "yes", label: t("예") },
                { value: "no", label: t("아니오") },
              ]}
              defaultValue={myReview?.revisit_intent === true ? "yes" : myReview?.revisit_intent === false ? "no" : ""}
            />

            <div>
              <label htmlFor="comment" className="text-sm font-medium">
                {t("한 줄 코멘트")}
              </label>
              <Textarea
                id="comment"
                name="comment"
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                maxLength={COMMENT_MAX}
                rows={2}
                placeholder={t("예: 만두피가 얇고 속 간이 정확하다")}
                className="mt-2 text-base"
              />
              <p className="mt-1 text-right text-xs text-muted-foreground tabular-nums">
                {comment.length}/{COMMENT_MAX}
              </p>
            </div>
          </CollapsibleContent>
        </Collapsible>
      </div>

      <div className="border-t bg-background px-5 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] md:rounded-b-xl">
        {state && !state.ok ? (
          <p role="alert" className="mb-2 text-sm font-medium text-destructive">
            {state.error}
          </p>
        ) : null}
        <Button type="submit" size="cta" className="w-full" disabled={saving || score === null || !reasonOk}>
          {t(saving ? "저장하는 중…" : myReview ? "평가 고치기" : "평가 저장하기")}
        </Button>
      </div>
    </form>
  )
}

/**
 * 저장 직후 짝 비교 한 번 (TIERS.md §6-3). 예전 점수는 보이지 않는다. 한 번 누르면 끝난다.
 * 답을 보내지 못해도 시트는 닫는다 (평가는 이미 저장됐고, 이 질문은 선택이다).
 */
function PairStep({ pair, saved, onDone }: { pair: PairQuestion; saved: string; onDone: () => void }) {
  const { t } = useI18n()
  const [sending, startSending] = useTransition()
  const answer = (winner: "a" | "b" | null) =>
    startSending(async () => {
      await answerPair(pair.id, winner).catch(() => false)
      onDone()
    })
  const choice = (winner: "a" | "b", name: string, when: Msg) => (
    <Button
      type="button"
      variant="outline"
      disabled={sending}
      onClick={() => answer(winner)}
      className="h-auto min-h-14 w-full flex-col items-start gap-0.5 px-4 py-2.5 text-left whitespace-normal"
    >
      <span className="text-[13px] font-normal text-muted-foreground">{t(when)}</span>
      <span className="text-base font-semibold break-words">{name}</span>
    </Button>
  )
  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-5 pt-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
      <p role="status" className="flex items-center gap-1.5 text-[15px] font-semibold">
        <Check aria-hidden strokeWidth={2.4} className="size-4" />
        {saved}
      </p>
      <p className="mt-0.5 text-sm text-muted-foreground">{t("가게 점수는 {when}에 새로 계산해요.", { when: t(SCORE_SCHEDULE) })}</p>
      <DialogTitle className="mt-6 text-lg font-bold">{t("하나만 더요. 어디가 더 맛있었나요?")}</DialogTitle>
      <DialogDescription className="mt-1 text-sm">{t("같은 종류의 가게 두 곳이에요. 점수는 생각하지 말고 맛만 떠올려 골라 주세요.")}</DialogDescription>
      <div className="mt-5 grid gap-2">
        {choice("a", pair.a, "방금 평가한 곳")}
        {choice("b", pair.b, "전에 평가한 곳")}
        <Button type="button" variant="ghost" size="touch" disabled={sending} onClick={() => answer(null)} className="w-full">
          {t("건너뛰기")}
        </Button>
      </div>
    </div>
  )
}

function TagChip({
  tag,
  checked,
  disabled,
  onToggle,
}: {
  tag: Tag
  checked: boolean
  disabled: boolean
  onToggle: (id: number) => void
}) {
  const { tx } = useI18n()
  return (
    <label className={cn("relative", disabled && "opacity-50")}>
      <input
        type="checkbox"
        name="tagIds"
        value={tag.id}
        checked={checked}
        disabled={disabled}
        onChange={() => onToggle(tag.id)}
        className="peer sr-only"
      />
      <span
        className={cn(
          "inline-flex h-11 items-center border px-4 text-[15px] transition-colors select-none",
          disabled ? "cursor-not-allowed" : "cursor-pointer hover:bg-muted active:translate-y-px",
          "peer-focus-visible:ring-3 peer-focus-visible:ring-ring/50",
          // 고른 태그는 테두리·채움·굵기에 체크 표시까지 붙여, 색을 못 가려도 알 수 있게 한다
          "peer-checked:border-foreground peer-checked:bg-accent peer-checked:pl-3 peer-checked:font-semibold peer-checked:[&>svg]:block",
        )}
      >
        <Check aria-hidden strokeWidth={2.4} className="mr-1 hidden size-4" />
        {tx(tag.label)}
      </span>
    </label>
  )
}

function OptionalRadios({
  name,
  legend,
  options,
  defaultValue,
  hint,
}: {
  name: string
  legend: string
  options: { value: string; label: string }[]
  defaultValue: string
  hint?: (value: string) => string
}) {
  const [value, setValue] = useState(defaultValue)
  const { t } = useI18n()
  return (
    <fieldset>
      <legend className="text-sm font-medium">{legend}</legend>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {[...options, { value: "", label: t("안 고름") }].map((o) => (
          <label key={o.value} className="relative">
            <input
              type="radio"
              name={name}
              value={o.value}
              checked={value === o.value}
              onChange={() => setValue(o.value)}
              className="peer sr-only"
            />
            <span
              className={cn(
                "inline-flex h-11 min-w-11 cursor-pointer items-center justify-center rounded-lg border px-3 text-[15px] tabular-nums transition-colors select-none",
                "peer-focus-visible:ring-3 peer-focus-visible:ring-ring/50 hover:bg-muted active:translate-y-px",
                // "안 고름"은 처음부터 골라진 기본값이라 채우지 않고 테두리로만 골랐음을 보인다 (채운 것이 "고르지 않음"이 되지 않게)
                o.value === ""
                  ? "text-muted-foreground peer-checked:border-foreground peer-checked:text-foreground"
                  : "peer-checked:border-foreground peer-checked:bg-accent peer-checked:font-semibold",
              )}
            >
              {o.label}
            </span>
          </label>
        ))}
      </div>
      {hint ? (
        <p aria-live="polite" className="mt-2 text-sm text-muted-foreground">
          {hint(value)}
        </p>
      ) : null}
    </fieldset>
  )
}
