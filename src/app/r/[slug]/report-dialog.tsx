"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { useActionState, useState } from "react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Textarea } from "@/components/ui/textarea"
import { orFailed, submitKeepingInput } from "@/lib/action-error"
import { useI18n } from "@/lib/i18n/client"
import { report, type ReportState } from "./actions"

const triggerClass =
  "-mx-2 inline-flex h-11 min-w-11 items-center justify-center rounded-md px-2 text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"

/** 가게 정보 정정 요청, 평가 신고. 운영자 화면의 신고 목록으로 간다. */
export function ReportDialog({
  targetType,
  targetId,
  label,
  title,
  loggedIn,
}: {
  targetType: "restaurant" | "review"
  targetId: number
  label: string
  title: string
  loggedIn: boolean
}) {
  const pathname = usePathname()
  const [open, setOpen] = useState(false)

  if (!loggedIn) {
    return (
      <Link href={`/login?next=${encodeURIComponent(pathname)}`} className={triggerClass}>
        {label}
      </Link>
    )
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger className={triggerClass}>{label}</DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <ReportForm targetType={targetType} targetId={targetId} title={title} onSent={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  )
}

/** 대화창 안에 두어 닫으면 함께 사라진다. 다시 열 때 지난번 오류 문구가 남지 않는다. */
function ReportForm({
  targetType,
  targetId,
  title,
  onSent,
}: {
  targetType: "restaurant" | "review"
  targetId: number
  title: string
  onSent: () => void
}) {
  const { t } = useI18n()
  const [state, formAction, sending] = useActionState<ReportState, FormData>(async (prev, fd) => {
    const result = await orFailed(t, () => report(prev, fd), {
      lost: "연결이 끊겨 보냈는지 확인하지 못했어요. 연결을 확인하고 다시 보내 주세요.",
      failed: "보내지 못했어요. 잠시 뒤 다시 보내 주세요.",
    })
    if (result?.ok) {
      toast.success(t("보냈어요. 운영자가 확인합니다."))
      onSent()
    }
    return result
  }, null)

  return (
    <form onSubmit={submitKeepingInput(formAction)} className="grid gap-4">
      <DialogHeader>
        <DialogTitle>{title}</DialogTitle>
        <DialogDescription>{t("무엇이 틀렸거나 문제인지 적어 주세요. 운영자만 봅니다.")}</DialogDescription>
      </DialogHeader>
      <input type="hidden" name="targetType" value={targetType} />
      <input type="hidden" name="targetId" value={targetId} />
      <label htmlFor={`reason-${targetType}-${targetId}`} className="sr-only">
        {t("내용")}
      </label>
      <Textarea
        id={`reason-${targetType}-${targetId}`}
        name="reason"
        required
        maxLength={500}
        rows={4}
        className="text-base"
        placeholder={t(targetType === "restaurant" ? "예: 폐업했어요 / 주소가 바뀌었어요" : "예: 가게와 상관없는 광고예요")}
      />
      {state && !state.ok ? (
        <p role="alert" className="text-sm font-medium text-destructive">
          {state.error}
        </p>
      ) : null}
      <DialogFooter>
        <Button type="submit" size="touch" disabled={sending}>
          {t(sending ? "보내는 중…" : "보내기")}
        </Button>
      </DialogFooter>
    </form>
  )
}
