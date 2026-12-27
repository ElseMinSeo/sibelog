"use client"

import { useEffect, useState } from "react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { useI18n } from "@/lib/i18n/client"

const CARD_URL = "/me/taste-card"

/**
 * 입맛 리포트 카드 공유. 휴대폰은 공유 창(인스타·카톡), 안 되는 브라우저는 이미지 내려받기.
 * 사파리는 누른 순간에 바로 공유 창을 열어야 해서, 카드 이미지를 화면이 열릴 때 미리 받아 둔다.
 */
export function ShareCardButton() {
  const { t, locale } = useI18n()
  const [file, setFile] = useState<File | null>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let alive = true
    fetch(CARD_URL)
      .then((res) => (res.ok ? res.blob() : Promise.reject(new Error(String(res.status)))))
      .then((blob) => alive && setFile(new File([blob], "sibelog-taste.png", { type: "image/png" })))
      .catch(() => alive && setFailed(true))
    return () => {
      alive = false
    }
  }, [locale]) // 언어를 바꾸면 그 언어의 카드로 다시 받는다

  function share() {
    if (!file) return
    if (navigator.canShare?.({ files: [file] })) {
      navigator.share({ files: [file], title: t("내 입맛 리포트") }).catch((e: unknown) => {
        if (!(e instanceof DOMException && e.name === "AbortError")) toast.error(t("공유하지 못했어요. 다시 눌러 주세요."))
      })
      return
    }
    const url = URL.createObjectURL(file)
    const a = document.createElement("a")
    a.href = url
    a.download = file.name
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  if (failed) {
    // 미리 받지 못했으면 이미지를 새 창으로 연다 (길게 눌러 저장)
    return (
      <Button asChild variant="outline" size="touch">
        <a href={CARD_URL} target="_blank" rel="noopener">
          {t("카드 보기")}
        </a>
      </Button>
    )
  }
  return (
    <Button type="button" variant="outline" size="touch" disabled={!file} onClick={share}>
      {t(file ? "카드로 공유" : "카드 만드는 중…")}
    </Button>
  )
}
