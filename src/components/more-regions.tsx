"use client"

import { ChevronDown } from "lucide-react"
import { useState } from "react"
import { useI18n } from "@/lib/i18n/client"

/**
 * 나머지 동네 목록. 데스크톱은 늘 펼쳐 두고, 폰은 길어서 접어 둔다 (버튼으로 펼침).
 * 목록은 서버에서 그린 것을 children으로 받는다.
 */
export function MoreRegions({ total, children }: { total: number; children: React.ReactNode }) {
  const [open, setOpen] = useState(false)
  const { t } = useI18n()
  return (
    <div className="mt-6">
      <button
        type="button"
        aria-expanded={open}
        aria-controls="more-regions"
        onClick={() => setOpen((v) => !v)}
        className="flex h-12 w-full items-center justify-center gap-1.5 rounded-lg border bg-card text-[15px] font-medium transition-colors hover:bg-accent focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none active:bg-accent md:hidden"
      >
        {open ? t("다른 동네 접기") : t("다른 동네 {n}곳 보기", { n: total })}
        <ChevronDown aria-hidden className={`size-4 transition-transform duration-200 ease-out-soft motion-reduce:transition-none ${open ? "rotate-180" : ""}`} />
      </button>
      <div id="more-regions" className={open ? "mt-3 md:mt-0" : "hidden md:block"}>
        {children}
      </div>
    </div>
  )
}
