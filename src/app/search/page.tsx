import type { Metadata } from "next"
import Link from "next/link"
import { RegionChips } from "@/components/browse"
import { RestaurantList } from "@/components/restaurant-list"
import { SearchForm } from "@/components/search-form"
import { browseCounts, SEARCH_LIMIT, searchRestaurants } from "@/lib/data"

const SUGGESTED_REGIONS = 12

export async function generateMetadata({ searchParams }: PageProps<"/search">): Promise<Metadata> {
  const { q } = await searchParams
  const query = typeof q === "string" ? q.trim() : ""
  return { title: query ? `"${query}" 검색` : "검색", robots: { index: false } }
}

export default async function SearchPage({ searchParams }: PageProps<"/search">) {
  const { q } = await searchParams
  const query = typeof q === "string" ? q.trim().slice(0, 60) : ""
  const results = query ? await searchRestaurants(query) : []
  // 검색어가 없거나 결과가 없으면 동네를 골라 다시 찾게 한다
  const regions = results.length ? [] : (await browseCounts()).regions.slice(0, SUGGESTED_REGIONS)

  return (
    <div className="mx-auto max-w-3xl px-4 pt-6 pb-16 md:px-6 md:pt-10">
      <h1 className="sr-only">가게 검색</h1>
      <SearchForm defaultValue={query} autoFocus={!query} />
      {query ? (
        <section aria-live="polite" className="mt-8">
          <h2 className="mb-3 text-[15px] text-muted-foreground">
            {results.length >= SEARCH_LIMIT ? (
              <>
                &lsquo;{query}&rsquo; 검색 결과가 많아 {SEARCH_LIMIT}곳까지 보여 줍니다. 낱말을 더 넣으면 좁혀집니다.
              </>
            ) : (
              <>
                &lsquo;{query}&rsquo; 검색 결과 {results.length}곳
              </>
            )}
          </h2>
          {results.length ? (
            <RestaurantList items={results} />
          ) : (
            <div className="rounded-xl border border-dashed px-4 py-8 text-center">
              <p className="text-[15px]">맞는 가게가 없습니다. 띄어쓰기를 바꾸거나 동네 이름으로 찾아보세요.</p>
              <Link
                href="/add"
                className="mt-4 inline-flex h-11 items-center keycap rounded-lg bg-primary px-4 text-[15px] font-medium text-primary-foreground transition-colors duration-150 hover:bg-primary/90 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none active:translate-y-px"
              >
                가게 등록하기
              </Link>
            </div>
          )}
        </section>
      ) : null}
      {regions.length ? (
        <section aria-labelledby="region-chips" className="mt-10">
          <h2 id="region-chips" className="mb-3 text-lg font-bold tracking-tight">
            동네로 찾기
          </h2>
          <RegionChips items={regions} />
        </section>
      ) : null}
    </div>
  )
}
