import type { Metadata } from "next"
import Link from "next/link"
import { RestaurantList } from "@/components/restaurant-list"
import { SearchForm } from "@/components/search-form"
import { searchRestaurants } from "@/lib/data"

export async function generateMetadata({ searchParams }: PageProps<"/search">): Promise<Metadata> {
  const { q } = await searchParams
  const query = typeof q === "string" ? q.trim() : ""
  return { title: query ? `"${query}" 검색` : "검색", robots: { index: false } }
}

export default async function SearchPage({ searchParams }: PageProps<"/search">) {
  const { q } = await searchParams
  const query = typeof q === "string" ? q.trim().slice(0, 60) : ""
  const results = query ? await searchRestaurants(query) : []

  return (
    <div className="mx-auto max-w-2xl px-4 pt-6 pb-16">
      <h1 className="sr-only">가게 검색</h1>
      <SearchForm defaultValue={query} autoFocus={!query} />
      {query ? (
        <section aria-live="polite" className="mt-6">
          <h2 className="text-[15px] text-muted-foreground">
            &lsquo;{query}&rsquo; 검색 결과 {results.length}곳
          </h2>
          {results.length ? (
            <div className="mt-3">
              <RestaurantList items={results} />
            </div>
          ) : (
            <div className="mt-3 rounded-xl border border-dashed px-4 py-8 text-center">
              <p className="text-[15px]">맞는 가게가 없습니다. 띄어쓰기를 바꾸거나 동네 이름으로 찾아보세요.</p>
              <Link
                href="/add"
                className="mt-4 inline-flex h-11 items-center keycap rounded-lg bg-primary px-4 text-[15px] font-medium text-primary-foreground hover:bg-primary/90 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none active:translate-y-px"
              >
                가게 등록하기
              </Link>
            </div>
          )}
        </section>
      ) : null}
    </div>
  )
}
