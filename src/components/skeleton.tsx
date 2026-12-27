"use client"

import { useI18n } from "@/lib/i18n/client"
import { cn } from "@/lib/utils"

/** 불러오는 동안 자리를 잡아 두는 회색 면. 움직임 줄이기 설정이면 깜빡이지 않는다. */
export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden className={cn("rounded-md bg-muted motion-safe:animate-pulse", className)} />
}

/** 페이지 전체를 불러오는 중. 화면 읽기 프로그램에는 한 번만 알린다. */
export function LoadingPage({ children, className }: { children: React.ReactNode; className?: string }) {
  const { t } = useI18n()
  return (
    <div role="status" aria-busy className={className}>
      <span className="sr-only">{t("불러오는 중…")}</span>
      {children}
    </div>
  )
}

/** 가게 목록 줄 몇 개 */
export function ListSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div className="divide-y rounded-xl border bg-card">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex min-h-16 items-center gap-3 px-4 py-3">
          <div className="flex-1 space-y-2">
            <Skeleton className="h-4 w-2/5 bg-accent" />
            <Skeleton className="h-3 w-3/5 bg-accent" />
          </div>
          <Skeleton className="h-5 w-10 bg-accent" />
        </div>
      ))}
    </div>
  )
}
