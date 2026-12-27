"use client"

import { ChevronLeft, Share } from "lucide-react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { useI18n } from "@/lib/i18n/client"
import { cameFromInsideApp } from "@/lib/nav-history"

const button =
  "inline-flex h-11 items-center gap-1 rounded-md px-2 text-[15px] font-medium text-muted-foreground transition-colors duration-150 hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none active:translate-y-px"

/** 가게 상세 맨 위: 뒤로(사이트 안에서 왔으면 브라우저 뒤로, 아니면 홈)와 공유(폰 공유 창, 없으면 링크 복사). */
export function DetailToolbar({ title, path }: { title: string; path: string }) {
  const router = useRouter()
  const { t } = useI18n()

  function back() {
    if (cameFromInsideApp()) router.back()
    else router.push("/")
  }

  async function share() {
    const url = new URL(path, window.location.origin).toString()
    if (navigator.share) {
      try {
        await navigator.share({ title, url })
      } catch (e) {
        // 공유 창을 닫은 것은 오류가 아니다
        if (e instanceof DOMException && e.name === "AbortError") return
        await copy(url)
      }
      return
    }
    await copy(url)
  }

  async function copy(url: string) {
    try {
      await navigator.clipboard.writeText(url)
      toast.success(t("가게 링크를 복사했습니다"))
    } catch {
      toast.error(t("링크를 복사하지 못했습니다. 주소창의 주소를 복사해 주세요."))
    }
  }

  return (
    <div className="-mx-2 mb-3 flex items-center justify-between">
      <button type="button" onClick={back} className={button}>
        <ChevronLeft aria-hidden className="size-5" />
        {t("뒤로")}
      </button>
      <button type="button" onClick={share} className={button}>
        <Share aria-hidden className="size-[18px]" />
        {t("공유")}
      </button>
    </div>
  )
}
