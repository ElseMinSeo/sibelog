import { ChevronRight } from "lucide-react"
import Link from "next/link"
import { ScoreCell } from "@/components/score"
import type { RestaurantListItem } from "@/lib/data"
import { getI18n } from "@/lib/i18n/server"
import { priceBandLabel } from "@/lib/rating/format"
import { restaurantPath } from "@/lib/url"

/**
 * 가게 목록. 행선지 판처럼 줄마다 같은 칸: 이름과 분류 · 점수.
 * 순위 번호는 달지 않는다: 평가 몇 개짜리 점수를 순위표처럼 읽게 해 쏠림을 부른다 (PRODUCT.md).
 * score=false: 모두 평가가 없는 목록 (첫 평가를 기다리는 가게)이라 점수 칸 대신 화살표.
 */
export async function RestaurantList({ items, score = true }: { items: RestaurantListItem[]; score?: boolean }) {
  const { t, tx, name, place } = await getI18n()
  return (
    <ul className="divide-y rounded-xl border bg-card">
      {items.map((r) => (
        // 눌렀을 때 바탕이 목록의 둥근 모서리를 넘지 않게 첫 줄·끝 줄만 둥글게
        <li key={r.id} className="first:*:rounded-t-xl last:*:rounded-b-xl">
          <Link
            href={restaurantPath(r.slug)}
            className="group flex min-h-16 items-center gap-3 px-4 py-3 transition-colors duration-150 hover:bg-accent focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none active:bg-accent"
          >
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[16px] font-semibold">
                <span className="underline-draw">{name(r.name ?? "")}</span>
                {r.business_status === "closed" ? (
                  <span className="ml-1.5 border px-1.5 py-px align-[2px] text-[13px] font-medium text-muted-foreground">{t("폐업")}</span>
                ) : null}
              </span>
              <span className="block truncate text-[13px] text-muted-foreground">
                {[tx(r.category_name ?? ""), tx(priceBandLabel(r.price_band)), place(r.region ?? "")].filter(Boolean).join(" · ")}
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
    </ul>
  )
}
