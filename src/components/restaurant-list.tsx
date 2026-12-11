import Link from "next/link"
import { ScoreValue } from "@/components/score"
import type { RestaurantListItem } from "@/lib/data"
import { priceBandLabel } from "@/lib/rating/format"
import { restaurantPath } from "@/lib/url"

export function RestaurantList({ items }: { items: RestaurantListItem[] }) {
  return (
    <ul className="divide-y rounded-xl border bg-card">
      {items.map((r) => (
        <li key={r.id}>
          <Link
            href={restaurantPath(r.slug)}
            className="group flex min-h-16 items-center gap-3 px-4 py-3 transition-colors duration-150 first:rounded-t-xl last:rounded-b-xl hover:bg-accent focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none active:bg-accent"
          >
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
            <ScoreValue score={r.bayesian_score} reviewCount={r.review_count ?? 0} />
          </Link>
        </li>
      ))}
    </ul>
  )
}
