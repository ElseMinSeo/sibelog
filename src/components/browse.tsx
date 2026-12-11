import { ArrowRight } from "lucide-react"
import Link from "next/link"
import type { BrowseCount } from "@/lib/data"
import { cn } from "@/lib/utils"

// 홈·검색의 "동네로 찾기"·"종류로 찾기". 누르면 그 낱말로 검색한다 (검색은 이름·주소·분류를 본다).

const count = new Intl.NumberFormat("ko-KR")

/** 같은 이름의 동이 다른 구에도 있을 수 있어 구 이름을 함께 넣는다 (검색은 낱말을 모두 만족하는 가게만). */
export function regionQuery(r: BrowseCount) {
  return r.district && r.district !== r.name ? `${r.district} ${r.name}` : r.name
}

export function searchHref(q: string) {
  return `/search?q=${encodeURIComponent(q)}`
}

const tile =
  "lift group flex rounded-xl border bg-card transition-colors hover:border-input hover:bg-accent focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"

/** 큰 타일: 이름 위, 가게 수 아래. 폰 2열, 데스크톱 3열. */
export function RegionTiles({ items }: { items: BrowseCount[] }) {
  return (
    <ul className="grid grid-cols-2 gap-2.5 md:grid-cols-3 md:gap-3">
      {items.map((r) => (
        <li key={`${r.district}-${r.name}`}>
          <Link href={searchHref(regionQuery(r))} className={cn(tile, "min-h-24 flex-col justify-between p-4 md:min-h-32 md:p-5")}>
            <span className="text-lg leading-snug font-semibold md:text-xl">{r.name}</span>
            <span className="flex items-end justify-between gap-2">
              <span className="text-[15px] text-muted-foreground">
                <span className="text-2xl leading-none font-bold tracking-tight text-foreground tabular-nums md:text-[28px]">
                  {count.format(r.count)}
                </span>
                <span className="ml-0.5">곳</span>
              </span>
              <ArrowRight
                aria-hidden
                className="mb-0.5 size-5 text-muted-foreground transition-transform duration-200 ease-out-soft group-hover:translate-x-1 motion-reduce:transition-none"
              />
            </span>
          </Link>
        </li>
      ))}
    </ul>
  )
}

/** 정류장 목록처럼 한 줄에 이름과 가게 수. 폰 2열, 데스크톱 4열. */
export function RegionRows({ items, id }: { items: BrowseCount[]; id?: string }) {
  return (
    <ul id={id} className="grid grid-cols-2 gap-x-5 md:grid-cols-4 md:gap-x-8">
      {items.map((r) => (
        <li key={`${r.district}-${r.name}`} className="border-b">
          <Link
            href={searchHref(regionQuery(r))}
            className="group flex h-12 items-center justify-between gap-2 rounded-sm text-[15px] transition-colors hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
          >
            <span className="min-w-0 truncate">
              <span className="underline-draw">{r.name}</span>
            </span>
            <span className="text-muted-foreground tabular-nums">{count.format(r.count)}</span>
          </Link>
        </li>
      ))}
    </ul>
  )
}

/** 종류 7개: 폰·태블릿은 옆으로 넘기는 한 줄, 넓은 화면은 7칸. */
export function CategoryTiles({ items }: { items: BrowseCount[] }) {
  return (
    <ul className="-mx-4 flex snap-x scroll-px-4 gap-2.5 overflow-x-auto px-4 pt-0.5 pb-2 md:-mx-6 md:scroll-px-6 md:gap-3 md:px-6 lg:mx-0 lg:grid lg:grid-cols-7 lg:overflow-visible lg:px-0 lg:pb-0">
      {items.map((c) => (
        <li key={c.name} className="w-32 shrink-0 snap-start md:w-36 lg:w-auto">
          <Link href={searchHref(c.name)} className={cn(tile, "h-full min-h-24 flex-col justify-between p-4")}>
            <span className="text-[17px] leading-snug font-semibold">{c.name}</span>
            <span className="mt-3 text-sm text-muted-foreground">
              <span className="text-lg font-bold text-foreground tabular-nums">{count.format(c.count)}</span>
              <span className="ml-0.5">곳</span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  )
}

/** 결과가 없을 때·검색어가 없을 때 동네 고르기: 가게 많은 동네부터 칩으로. */
export function RegionChips({ items }: { items: BrowseCount[] }) {
  return (
    <ul className="flex flex-wrap gap-2">
      {items.map((r) => (
        <li key={`${r.district}-${r.name}`}>
          <Link
            href={searchHref(regionQuery(r))}
            className="lift inline-flex h-11 items-center gap-1.5 rounded-full border bg-card px-4 text-[15px] transition-colors hover:border-input hover:bg-accent focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
          >
            {r.name}
            <span className="text-[13px] text-muted-foreground tabular-nums">{count.format(r.count)}</span>
          </Link>
        </li>
      ))}
    </ul>
  )
}
