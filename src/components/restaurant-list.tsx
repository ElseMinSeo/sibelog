import { ChevronRight } from "lucide-react"
import Link from "next/link"
import { ScoreCell } from "@/components/score"
import type { RestaurantListItem } from "@/lib/data"
import { priceBandLabel } from "@/lib/rating/format"
import { restaurantPath } from "@/lib/url"

/**
 * 가게 목록. 행선지 판처럼 줄마다 같은 칸: (순위) · 이름과 분류 · 점수.
 * ranked: 점수 높은 가게처럼 순서가 뜻을 가질 때만 앞에 순위를 단다.
 * score=false: 모두 평가가 없는 목록 (첫 평가를 기다리는 가게)이라 점수 칸 대신 화살표.
 */
export function RestaurantList({
  items,
  ranked = false,
  score = true,
}: {
  items: RestaurantListItem[]
  ranked?: boolean
  score?: boolean
}) {
  const List = ranked ? "ol" : "ul"
  return (
    <List className="divide-y rounded-xl border bg-card">
      {items.map((r, i) => (
        // 눌렀을 때 바탕이 목록의 둥근 모서리를 넘지 않게 첫 줄·끝 줄만 둥글게
        <li key={r.id} className="first:*:rounded-t-xl last:*:rounded-b-xl">
          <Link
            href={restaurantPath(r.slug)}
            className="group flex min-h-16 items-center gap-3 px-4 py-3 transition-colors duration-150 hover:bg-accent focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none active:bg-accent"
          >
            {ranked ? (
              <span className="w-5 shrink-0 text-[15px] font-semibold text-muted-foreground tabular-nums">
                {i + 1}
                <span className="sr-only">위</span>
              </span>
            ) : null}
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[16px] font-semibold">
                <span className="underline-draw">{r.name}</span>
                {r.business_status === "closed" ? (
                  <span className="ml-1.5 rounded border px-1.5 py-px align-[2px] text-[13px] font-medium text-muted-foreground">폐업</span>
                ) : null}
              </span>
              <span className="block truncate text-[13px] text-muted-foreground">
                {[r.category_name, priceBandLabel(r.price_band), r.region].filter(Boolean).join(" · ")}
              </span>
            </span>
            {score ? (
              <ScoreCell score={r.bayesian_score} reviewCount={r.review_count ?? 0} />
            ) : (
              <ChevronRight
                aria-hidden
                className="size-5 shrink-0 text-muted-foreground transition-transform duration-200 ease-out-soft group-hover:translate-x-0.5 motion-reduce:transition-none"
              />
            )}
          </Link>
        </li>
      ))}
    </List>
  )
}
