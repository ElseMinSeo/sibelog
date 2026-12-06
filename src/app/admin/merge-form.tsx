"use client"

import { useActionState, useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { mergeRestaurants, type MergeState } from "./actions"

export function MergeForm() {
  const [state, formAction, pending] = useActionState<MergeState, FormData>(mergeRestaurants, null)
  const [source, setSource] = useState("")
  const [target, setTarget] = useState("")
  const [asked, setAsked] = useState("")
  // 확인한 뒤 입력을 바꾸면 다시 확인부터 한다
  const preview = state && "preview" in state && asked === `${source}|${target}` ? state.preview : null

  return (
    <form
      action={(fd) => {
        setAsked(`${source}|${target}`)
        formAction(fd)
      }}
      className="space-y-3"
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor="source" className="text-sm font-medium">
            없앨 가게 (중복)
          </label>
          <Input
            id="source"
            name="source"
            required
            value={source}
            onChange={(e) => setSource(e.target.value)}
            placeholder="번호 또는 /r/… 주소"
            className="mt-1 h-11 text-base"
          />
        </div>
        <div>
          <label htmlFor="target" className="text-sm font-medium">
            남길 가게
          </label>
          <Input
            id="target"
            name="target"
            required
            value={target}
            onChange={(e) => setTarget(e.target.value)}
            placeholder="번호 또는 /r/… 주소"
            className="mt-1 h-11 text-base"
          />
        </div>
      </div>

      {preview ? (
        <div role="alert" className="rounded-lg border border-foreground/30 p-3 text-[15px]">
          <p>
            <strong>{preview.source.name}</strong> ({preview.source.address})의 평가 {preview.moving}개를{" "}
            <strong>{preview.target.name}</strong> ({preview.target.address})로 옮깁니다.
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            같은 사람이 두 곳 모두 평가했으면 더 최근 평가만 남습니다. 되돌릴 수 없습니다.
          </p>
          <input type="hidden" name="confirm" value="1" />
        </div>
      ) : null}

      {state && "error" in state ? (
        <p role="alert" className="text-sm font-medium text-destructive">
          {state.error}
        </p>
      ) : null}
      {state?.ok ? (
        <p role="status" className="text-sm font-medium">
          {state.message}
        </p>
      ) : null}

      <Button type="submit" size="touch" variant={preview ? "default" : "outline"} disabled={pending}>
        {preview ? "확인했어요. 합치기" : "두 가게 확인하기"}
      </Button>
    </form>
  )
}
