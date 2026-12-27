import { ArrowRight } from "lucide-react"
import Link from "next/link"
import type { BrowseCount } from "@/lib/data"
import { getI18n } from "@/lib/i18n/server"
import { cn } from "@/lib/utils"

// 홈·검색의 "동네로 찾기"·"종류로 찾기". 누르면 그 낱말로 검색한다 (검색은 이름·주소·분류를 본다).

/**
 * 같은 이름의 동이 다른 구에도 있을 수 있어 구 이름을 함께 넣는다 (검색은 낱말을 모두 만족하는 가게만).
 * 한국어가 아니면 검색칸에도 영어 이름이 보이게 영어로 넣고, 검색이 한국어로 되돌린다 (searchRestaurants).
 */
function regionQuery(r: BrowseCount, place: (name: string) => string) {
  return r.district && r.district !== r.name ? `${place(r.district)} ${place(r.name)}` : place(r.name)
}

function searchHref(q: string) {
  return `/search?q=${encodeURIComponent(q)}`
}

const tile =
  "lift group flex rounded-xl border bg-card transition-colors hover:border-input hover:bg-accent focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"

/**
 * 큰 타일: 행선지 판처럼 동네 이름이 크게, 가게 수는 그 아래 작게. 폰 2열, 데스크톱 3열.
 * (숫자를 크게 두면 대시보드 지표처럼 읽혀서 이름을 앞세운다)
 */
export async function RegionTiles({ items }: { items: BrowseCount[] }) {
  const { rich, place } = await getI18n()
  return (
    <ul className="grid grid-cols-2 gap-2.5 md:grid-cols-3 md:gap-3">
      {items.map((r) => (
        <li key={`${r.district}-${r.name}`}>
          <Link href={searchHref(regionQuery(r, place))} className={cn(tile, "min-h-24 flex-col justify-between gap-3 p-4 md:min-h-28 md:p-5")}>
            <span className="text-lg leading-tight font-bold tracking-tight md:text-xl">{place(r.name)}</span>
            <span className="flex items-center justify-between gap-2 text-[15px] text-muted-foreground">
              <span>
                {rich("가게 {n}곳", { n: r.count }, { n: (n) => <span className="font-semibold text-foreground tabular-nums">{n}</span> })}
              </span>
              <ArrowRight
                aria-hidden
                className="size-5 transition-transform duration-200 ease-out-soft group-hover:translate-x-1 motion-reduce:transition-none"
              />
            </span>
          </Link>
        </li>
      ))}
    </ul>
  )
}

/** 정류장 목록처럼 한 줄에 이름과 가게 수. 폰 2열, 데스크톱 4열. */
export async function RegionRows({ items, id }: { items: BrowseCount[]; id?: string }) {
  const { num, place } = await getI18n()
  return (
    <ul id={id} className="grid grid-cols-2 gap-x-5 md:grid-cols-4 md:gap-x-8">
      {items.map((r) => (
        <li key={`${r.district}-${r.name}`} className="border-b">
          <Link
            href={searchHref(regionQuery(r, place))}
            className="group flex h-12 items-center justify-between gap-2 rounded-sm text-[15px] transition-colors hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
          >
            <span className="min-w-0 truncate">
              <span className="underline-draw">{place(r.name)}</span>
            </span>
            <span className="text-muted-foreground tabular-nums">{num(r.count)}</span>
          </Link>
        </li>
      ))}
    </ul>
  )
}

/** 종류 8개: 폰·태블릿은 옆으로 넘기는 한 줄, 넓은 화면은 8칸. */
export async function CategoryTiles({ items }: { items: BrowseCount[] }) {
  const { rich, tx } = await getI18n()
  return (
    // 테마를 바꿔 순서가 달라지면 줄을 새로 그려 처음 칸부터 보이게 (그대로 두면 브라우저가 옮겨 간 칸을 따라 끝까지 밀린다)
    <ul
      key={items.map((c) => c.name).join("|")}
      className="-mx-4 flex snap-x scroll-px-4 gap-2.5 overflow-x-auto px-4 pt-0.5 pb-2 md:-mx-6 md:scroll-px-6 md:gap-3 md:px-6 lg:mx-0 lg:grid lg:grid-cols-8 lg:overflow-visible lg:px-0 lg:pb-0">
      {items.map((c) => (
        <li key={c.name} className="w-32 shrink-0 snap-start md:w-36 lg:w-auto">
          <Link href={searchHref(tx(c.name))} className={cn(tile, "h-full min-h-24 flex-col justify-between p-4")}>
            <span className="text-lg leading-snug font-bold tracking-tight">{tx(c.name)}</span>
            <span className="mt-3 text-sm text-muted-foreground">
              {rich("{n}곳", { n: c.count }, { n: (n) => <span className="font-semibold text-foreground tabular-nums">{n}</span> })}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  )
}

/** 결과가 없을 때·검색어가 없을 때 동네 고르기: 가게 많은 동네부터 칩으로. */
export async function RegionChips({ items }: { items: BrowseCount[] }) {
  const { num, place } = await getI18n()
  return (
    <ul className="flex flex-wrap gap-2">
      {items.map((r) => (
        <li key={`${r.district}-${r.name}`}>
          <Link
            href={searchHref(regionQuery(r, place))}
            className="lift inline-flex h-11 items-center gap-1.5 border bg-card px-4 text-[15px] transition-colors hover:border-input hover:bg-accent focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
          >
            {place(r.name)}
            <span className="text-[13px] text-muted-foreground tabular-nums">{num(r.count)}</span>
          </Link>
        </li>
      ))}
    </ul>
  )
}
