"use client"

import { useRouter } from "next/navigation"
import { useActionState, useState } from "react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { SCORE_SCHEDULE } from "@/config/rating"
import { orFailed, submitKeepingInput } from "@/lib/action-error"
import { changeNickname, deleteAccount, deleteReview, type AccountState } from "./actions"

const textTrigger =
  "-mx-2 inline-flex h-11 min-w-11 items-center justify-center rounded-md px-2 text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"

export function NicknameDialog({ nickname }: { nickname: string }) {
  const [open, setOpen] = useState(false)
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger className={textTrigger}>닉네임 바꾸기</DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <NicknameForm nickname={nickname} onDone={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  )
}

/** 대화창 안에 두어 닫으면 함께 사라진다. 다시 열 때 지난번 오류 문구가 남지 않는다. */
function NicknameForm({ nickname, onDone }: { nickname: string; onDone: () => void }) {
  const router = useRouter()
  const [state, formAction, sending] = useActionState<AccountState, FormData>(async (prev, fd) => {
    const result = await orFailed(() => changeNickname(prev, fd), {
      lost: "연결이 끊겨 바뀌었는지 확인하지 못했어요. 화면을 새로 고쳐 확인해 주세요.",
      failed: "바꾸지 못했어요. 잠시 뒤 다시 해 주세요.",
    })
    if (result?.ok) {
      toast.success("닉네임을 바꿨어요.")
      onDone()
      router.refresh()
    }
    return result
  }, null)

  return (
    <form onSubmit={submitKeepingInput(formAction)} className="grid gap-4">
      <DialogHeader>
        <DialogTitle>닉네임 바꾸기</DialogTitle>
        <DialogDescription>평가 옆에 보이는 이름입니다. 한글·영문·숫자·밑줄로 2~12자, 30일에 한 번 바꿀 수 있어요.</DialogDescription>
      </DialogHeader>
      <label htmlFor="nickname" className="sr-only">
        새 닉네임
      </label>
      <Input
        id="nickname"
        name="nickname"
        required
        minLength={2}
        maxLength={12}
        autoComplete="nickname"
        spellCheck={false}
        defaultValue={nickname.startsWith("평가자-") ? "" : nickname}
        placeholder="예: 연희동만두"
        className="h-11 text-base"
      />
      {state && !state.ok ? (
        <p role="alert" className="text-sm font-medium text-destructive">
          {state.error}
        </p>
      ) : null}
      <DialogFooter>
        <Button type="submit" size="touch" disabled={sending}>
          {sending ? "바꾸는 중…" : "바꾸기"}
        </Button>
      </DialogFooter>
    </form>
  )
}

/** 평가 하나 지우기. 어느 가게의 몇 점인지 보여 주고 한 번 더 묻는다. */
export function DeleteReviewDialog({ reviewId, name, score }: { reviewId: number; name: string; score: number }) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [state, formAction, sending] = useActionState<AccountState, FormData>(async (prev, fd) => {
    const result = await orFailed(() => deleteReview(prev, fd), {
      lost: "연결이 끊겨 지워졌는지 확인하지 못했어요. 화면을 새로 고쳐 확인해 주세요.",
      failed: "지우지 못했어요. 잠시 뒤 다시 해 주세요.",
    })
    if (result?.ok) {
      toast.success("평가를 지웠어요.")
      setOpen(false)
      router.refresh()
    }
    return result
  }, null)

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger className={textTrigger} aria-label={`${name} 평가 지우기`}>
        지우기
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <form onSubmit={submitKeepingInput(formAction)} className="grid gap-4">
          <input type="hidden" name="reviewId" value={reviewId} />
          <DialogHeader>
            <DialogTitle>이 평가를 지울까요?</DialogTitle>
            <DialogDescription>
              <strong className="font-semibold text-foreground">
                {name} · {score}점
              </strong>
              <br />
              지운 평가와 올린 영수증은 되돌릴 수 없어요. 가게 점수에서는 {SCORE_SCHEDULE}에 빠집니다.
            </DialogDescription>
          </DialogHeader>
          {state && !state.ok ? (
            <p role="alert" className="text-sm font-medium text-destructive">
              {state.error}
            </p>
          ) : null}
          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="outline" size="touch">
                그만두기
              </Button>
            </DialogClose>
            <Button type="submit" variant="destructive" size="touch" disabled={sending}>
              {sending ? "지우는 중…" : "평가 지우기"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

/** 계정 지우기. 지울 평가 개수를 먼저 보여 주고 한 번 더 묻는다. 되돌릴 수 없다. */
export function DeleteAccountDialog({ reviewCount }: { reviewCount: number }) {
  const router = useRouter()
  const [state, formAction, sending] = useActionState<AccountState, FormData>(async () => {
    const result = await orFailed(deleteAccount, {
      lost: "연결이 끊겨 지워졌는지 확인하지 못했어요. 화면을 새로 고쳐 확인해 주세요.",
      failed: "지우지 못했어요. 잠시 뒤 다시 해 주세요.",
    })
    if (result?.ok) {
      toast.success("계정을 지웠어요. 그동안 고마웠습니다.")
      router.replace("/")
      router.refresh()
    }
    return result
  }, null)

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="outline" size="touch">
          계정 지우기
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <form onSubmit={submitKeepingInput(formAction)} className="grid gap-4">
          <DialogHeader>
            <DialogTitle>계정을 지울까요?</DialogTitle>
            <DialogDescription>
              {reviewCount > 0
                ? `남긴 평가 ${reviewCount}개가 함께 지워지고, 그 가게 점수는 ${SCORE_SCHEDULE}에 평가를 빼고 다시 계산합니다. `
                : ""}
              지운 계정과 평가는 되돌릴 수 없어요. 다시 가입하면 새 계정으로 시작합니다.
            </DialogDescription>
          </DialogHeader>
          {state && !state.ok ? (
            <p role="alert" className="text-sm font-medium text-destructive">
              {state.error}
            </p>
          ) : null}
          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="outline" size="touch">
                그만두기
              </Button>
            </DialogClose>
            <Button type="submit" variant="destructive" size="touch" disabled={sending}>
              {sending ? "지우는 중…" : "계정 지우기"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
