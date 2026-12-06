import Link from "next/link"
import { RestaurantList } from "@/components/restaurant-list"
import { SearchForm } from "@/components/search-form"
import { topRestaurants, unratedRestaurants } from "@/lib/data"

export default async function HomePage() {
  const [top, unrated] = await Promise.all([topRestaurants(10), unratedRestaurants(6)])
  return (
    <div className="mx-auto max-w-2xl px-4 pt-8 pb-16">
      <h1 className="text-[26px] leading-snug font-bold tracking-tight">맛 하나만 0~5점으로 매기는 식당 평가</h1>
      <p className="mt-2 text-[15px] text-muted-foreground">
        서비스·분위기는 빼고 맛만 봅니다. 대부분의 가게는 0~2점이고, 3점부터는 일부러 찾아갈 만한 곳입니다.
      </p>
      <div className="mt-6">
        <SearchForm />
      </div>

      <section aria-labelledby="top-heading" className="mt-10">
        <h2 id="top-heading" className="text-lg font-bold">
          점수 높은 가게
        </h2>
        {top.length ? (
          <div className="mt-3">
            <RestaurantList items={top} />
          </div>
        ) : (
          <p className="mt-3 rounded-xl border border-dashed px-4 py-6 text-center text-[15px] text-muted-foreground">
            아직 평가가 없습니다. 아는 가게를 찾아 첫 평가를 남겨 주세요.
          </p>
        )}
      </section>

      <section aria-labelledby="unrated-heading" className="mt-10">
        <h2 id="unrated-heading" className="text-lg font-bold">
          첫 평가를 기다리는 가게
        </h2>
        {unrated.length ? (
          <div className="mt-3">
            <RestaurantList items={unrated} />
          </div>
        ) : (
          <p className="mt-3 text-[15px] text-muted-foreground">평가 없는 가게가 없습니다.</p>
        )}
        <p className="mt-4 text-[15px]">
          찾는 가게가 없나요?{" "}
          <Link href="/add" className="font-medium underline underline-offset-4 hover:text-muted-foreground">
            가게 등록하기
          </Link>
        </p>
      </section>
    </div>
  )
}
