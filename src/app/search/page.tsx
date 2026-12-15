import type { Metadata } from "next"
import Link from "next/link"
import { RegionChips } from "@/components/browse"
import { RestaurantList } from "@/components/restaurant-list"
import { SearchForm } from "@/components/search-form"
import { Button } from "@/components/ui/button"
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
          {results.length ? (
            <>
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
              <RestaurantList items={results} />
            </>
          ) : (
            // 결과 없음: 제목 하나가 상황을 말하고, 다음 할 일(다시 찾기·동네 고르기)이 먼저, 등록은 보조 버튼으로
            <div className="border-t pt-6">
              <h2 className="text-xl font-bold tracking-tight">&lsquo;{query}&rsquo;에 맞는 가게가 없습니다</h2>
              <p className="mt-1 text-[15px] text-muted-foreground">
                띄어쓰기를 바꾸거나 동네 이름으로 찾아보세요. 찾는 가게가 아직 없다면 직접 등록할 수 있습니다.
              </p>
              <Button asChild variant="outline" size="touch" className="mt-4">
                <Link href="/add">가게 등록하기</Link>
              </Button>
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
