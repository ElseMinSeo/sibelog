"use client"

import { useRouter } from "next/navigation"
import { useEffect, useState, useTransition } from "react"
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
import { RECEIPT_MAX_AGE_DAYS, RECEIPT_MAX_BYTES, RECEIPT_MAX_SIDE } from "@/config/rating"
import { orFailed } from "@/lib/action-error"
import { useI18n } from "@/lib/i18n/client"
import { uploadReceipt } from "./receipt-actions"

export type MyReceipt = { status: string; visit_date: string | null; reject_reason: string | null } | null

/** 가게 화면의 "영수증 인증" 칸. 이 가게에 내 평가가 있을 때만 보인다. */
export function ReceiptPanel({ restaurantId, receipt }: { restaurantId: number; receipt: MyReceipt }) {
  const [open, setOpen] = useState(false)
  const { t, tx, date } = useI18n()
  const status = receipt?.status
  const canUpload = !receipt || status === "rejected"

  return (
    <section aria-labelledby="receipt-heading" className="mt-6 border-t pt-4">
      <h2 id="receipt-heading" className="text-[15px] font-semibold">
        {t("영수증 인증##title")}
      </h2>
      <p role="status" className="mt-1 text-sm text-muted-foreground">
        {status === "verified"
          ? `${t("내 평가는 영수증으로 인증됐어요.")}${receipt?.visit_date ? ` ${t("영수증 날짜 {date}.", { date: date(receipt.visit_date) })}` : ""}`
          : status === "pending"
            ? t("영수증을 확인하고 있어요. 끝나면 여기와 평가 목록에 표시됩니다.")
            : status === "rejected"
              ? `${t("영수증을 인증하지 못했어요.")} ${tx(receipt?.reject_reason ?? "")}`
              : t("다녀온 날의 영수증을 올리면 내 평가에 '영수증 인증'이 붙어요. 점수에는 영향이 없어요.")}
      </p>
      {canUpload ? (
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button variant="outline" size="touch" className="mt-3">
              {t(status === "rejected" ? "영수증 다시 올리기" : "영수증 올리기")}
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-md">
            <ReceiptForm restaurantId={restaurantId} onDone={() => setOpen(false)} />
          </DialogContent>
        </Dialog>
      ) : null}
    </section>
  )
}

/** 대화창 안에 두어 닫으면 고른 사진과 오류 문구가 함께 사라진다. */
function ReceiptForm({ restaurantId, onDone }: { restaurantId: number; onDone: () => void }) {
  const router = useRouter()
  const { t } = useI18n()
  const [file, setFile] = useState<File | null>(null)
  const [preview, setPreview] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [sending, startTransition] = useTransition()

  // 미리 보기 주소는 사진을 바꾸거나 창을 닫을 때 풀어 준다
  useEffect(() => () => void (preview && URL.revokeObjectURL(preview)), [preview])

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!file) return setError(t("영수증 사진을 골라 주세요."))
    setError(null)
    startTransition(async () => {
      const image = await shrink(file)
      if (image.size > RECEIPT_MAX_BYTES) return setError(t("사진이 너무 커요. 3MB 이하로 올려 주세요."))
      const fd = new FormData()
      fd.set("restaurantId", String(restaurantId))
      fd.set("image", image, "receipt.jpg")
      const result = await orFailed(t, () => uploadReceipt(null, fd), {
        lost: "연결이 끊겨 올라갔는지 확인하지 못했어요. 화면을 새로 고쳐 확인해 주세요.",
        failed: "올리지 못했어요. 잠시 뒤 다시 올려 주세요.",
      })
      if (!result?.ok) return setError(result?.error ?? t("올리지 못했어요. 잠시 뒤 다시 올려 주세요."))
      if (result.status === "verified") toast.success(t("영수증을 인증했어요."))
      else if (result.status === "pending") toast.success(t("영수증을 받았어요. 확인이 끝나면 표시됩니다."))
      else toast.error(`${t("영수증을 인증하지 못했어요.")} ${"reason" in result ? result.reason : ""}`)
      onDone()
      router.refresh()
    })
  }

  return (
    <form onSubmit={onSubmit} className="grid gap-4" noValidate>
      <DialogHeader>
        <DialogTitle>{t("영수증 올리기")}</DialogTitle>
        <DialogDescription>
          {t("가게 이름과 날짜가 보이게 찍어 주세요. 카드 번호는 가려도 됩니다. 사진은 확인이 끝나면 지웁니다.")}
        </DialogDescription>
      </DialogHeader>
      <div>
        <label htmlFor="receipt-image" className="text-[15px] font-semibold">
          {t("영수증 사진")}
        </label>
        <p id="receipt-hint" className="text-sm text-muted-foreground">
          {t("다녀온 지 {n}일 안의 영수증만 인증합니다.", { n: RECEIPT_MAX_AGE_DAYS })}
        </p>
        <input
          id="receipt-image"
          name="image"
          type="file"
          accept="image/*"
          required
          aria-describedby={error ? "receipt-hint receipt-error" : "receipt-hint"}
          aria-invalid={Boolean(error) || undefined}
          onChange={(e) => {
            const picked = e.currentTarget.files?.[0] ?? null
            setFile(picked)
            setPreview(picked ? URL.createObjectURL(picked) : null)
            setError(null)
          }}
          className="mt-2 block w-full text-sm text-muted-foreground file:mr-3 file:h-11 file:cursor-pointer file:border file:border-input file:bg-background file:px-4 file:text-[15px] file:font-medium file:text-foreground hover:file:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
        />
      </div>
      {preview ? (
        // 고른 사진 미리 보기 (브라우저 안에만 있는 주소라 next/image를 쓰지 않는다)
        // eslint-disable-next-line @next/next/no-img-element
        <img src={preview} alt={t("고른 영수증 사진")} className="max-h-64 w-full border bg-muted object-contain" />
      ) : null}
      {error ? (
        <p id="receipt-error" role="alert" className="text-sm font-medium text-destructive">
          {error}
        </p>
      ) : null}
      <DialogFooter>
        <DialogClose asChild>
          <Button type="button" variant="outline" size="touch">
            {t("그만두기")}
          </Button>
        </DialogClose>
        <Button type="submit" size="touch" disabled={sending}>
          {t(sending ? "보내는 중…" : "영수증 보내기")}
        </Button>
      </DialogFooter>
    </form>
  )
}

/**
 * 사진을 긴 변 RECEIPT_MAX_SIDE px JPEG로 다시 만든다. 용량이 줄고, 사진 속 촬영 위치(EXIF)가 지워진다.
 * 브라우저가 열지 못하는 형식이면 그대로 보낸다 (서버가 형식을 확인한다).
 */
async function shrink(file: File): Promise<Blob> {
  try {
    const bitmap = await createImageBitmap(file)
    const scale = Math.min(1, RECEIPT_MAX_SIDE / Math.max(bitmap.width, bitmap.height))
    const canvas = document.createElement("canvas")
    canvas.width = Math.max(1, Math.round(bitmap.width * scale))
    canvas.height = Math.max(1, Math.round(bitmap.height * scale))
    const ctx = canvas.getContext("2d")
    if (!ctx) return file
    ctx.fillStyle = "#fff" // 투명한 PNG가 검게 나오지 않게
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    bitmap.close()
    return (await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.85))) ?? file
  } catch {
    return file
  }
}
