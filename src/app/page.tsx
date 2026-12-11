import Link from "next/link"
import { Suspense } from "react"
import { CategoryTiles, RegionRows, RegionTiles } from "@/components/browse"
import { MoreRegions } from "@/components/more-regions"
import { RestaurantList } from "@/components/restaurant-list"
import { SearchForm } from "@/components/search-form"
import { ListSkeleton, LoadingPage, Skeleton } from "@/components/skeleton"
import { SCORE_LABELS } from "@/config/rating"
import { browseCounts, topRestaurants, unratedRestaurants } from "@/lib/data"

const BIG_REGIONS = 6

/**
 * 홈: 검색 포털 (2026-12-11). 검색 → 동네로 찾기 → 종류로 찾기 → 점수 높은 가게·첫 평가를 기다리는 가게.
 * 검색 면은 바로 그리고, DB를 읽는 아래쪽은 불러오는 동안 뼈대를 보인다.
 * (loading.tsx 대신 Suspense: loading.tsx는 하위 화면까지 덮어 없는 가게·운영자 화면이 404 대신 200을 돌려준다)
 */
export default function HomePage() {
  return (
    <div className="mx-auto max-w-6xl px-4 pt-5 pb-16 md:px-6 md:pt-8">
      <section className="pt-3 md:rounded-2xl md:border md:bg-card md:px-10 md:py-12 lg:grid lg:grid-cols-[minmax(0,1fr)_17rem] lg:items-center lg:gap-14 lg:px-14 lg:py-14">
        <div>
          <h1 className="text-[26px] leading-tight font-bold tracking-tight text-balance md:text-[34px] lg:text-[38px]">
            맛 하나만 0~5점으로 매기는 식당 평가
          </h1>
          <p className="mt-3 max-w-prose text-[15px] text-muted-foreground md:text-base">
            서비스·분위기는 빼고 맛만 봅니다. 대부분의 가게는 0~2점이고, 3점부터는 일부러 찾아갈 만한 곳입니다.
          </p>
          <div className="mt-6 max-w-3xl md:mt-8">
            <SearchForm />
          </div>
        </div>
        <ScoreScale />
      </section>

      <Suspense fallback={<BrowseSkeleton />}>
        <Browse />
      </Suspense>
    </div>
  )
}

function BrowseSkeleton() {
  return (
    <LoadingPage>
      <Skeleton className="mt-12 mb-4 h-7 w-32 md:mt-16" />
      <div className="grid grid-cols-2 gap-2.5 md:grid-cols-3 md:gap-3">
        {Array.from({ length: 6 }, (_, i) => (
          <Skeleton key={i} className="h-24 rounded-xl md:h-32" />
        ))}
      </div>
      <Skeleton className="mt-12 mb-4 h-7 w-32 md:mt-16" />
      <div className="max-w-3xl">
        <ListSkeleton />
      </div>
    </LoadingPage>
  )
}

async function Browse() {
  const [top, unrated, counts] = await Promise.all([topRestaurants(10), unratedRestaurants(6), browseCounts()])
  const bigRegions = counts.regions.slice(0, BIG_REGIONS)
  const otherRegions = counts.regions.slice(BIG_REGIONS)

  return (
    <>
      <section aria-labelledby="regions-heading" className="mt-12 md:mt-16">
        <SectionHead id="regions-heading" title="동네로 찾기" note={counts.regions.length ? "숫자는 영업 중인 가게 수" : null} />
        {counts.regions.length ? (
          <>
            <RegionTiles items={bigRegions} />
            {otherRegions.length ? (
              <MoreRegions total={otherRegions.length}>
                <RegionRows items={otherRegions} />
              </MoreRegions>
            ) : null}
          </>
        ) : (
          <p className="rounded-xl border border-dashed px-4 py-8 text-center text-[15px] text-muted-foreground">
            아직 등록된 가게가 없습니다.{" "}
            <Link href="/add" className="font-medium text-foreground underline underline-offset-4">
              가게 등록하기
            </Link>
          </p>
        )}
      </section>

      {counts.categories.length ? (
        <section aria-labelledby="categories-heading" className="mt-12 md:mt-16">
          <SectionHead id="categories-heading" title="종류로 찾기" />
          <CategoryTiles items={counts.categories} />
        </section>
      ) : null}

      <div className="mt-12 grid gap-12 md:mt-16 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:gap-10">
        <section aria-labelledby="top-heading">
          <SectionHead id="top-heading" title="점수 높은 가게" />
          {top.length ? (
            <RestaurantList items={top} />
          ) : (
            <p className="rounded-xl border border-dashed px-4 py-6 text-center text-[15px] text-muted-foreground">
              아직 평가가 없습니다. 아는 가게를 찾아 첫 평가를 남겨 주세요.
            </p>
          )}
        </section>

        <section aria-labelledby="unrated-heading">
          <SectionHead id="unrated-heading" title="첫 평가를 기다리는 가게" />
          {unrated.length ? (
            <RestaurantList items={unrated} />
          ) : (
            <p className="text-[15px] text-muted-foreground">평가 없는 가게가 없습니다.</p>
          )}
          <p className="mt-4 text-[15px]">
            찾는 가게가 없나요?{" "}
            <Link
              href="/add"
              className="inline-flex min-h-11 items-center font-medium underline underline-offset-4 transition-colors duration-150 hover:text-muted-foreground"
            >
              가게 등록하기
            </Link>
          </p>
        </section>
      </div>
    </>
  )
}

/** 넓은 화면의 검색 면 오른쪽: 점수 0~5의 뜻. 점수 숫자만 강조색 (평가 화면의 문구와 같다). */
function ScoreScale() {
  return (
    <section aria-labelledby="scale-heading" className="hidden lg:block">
      <h2 id="scale-heading" className="text-[15px] font-semibold">
        점수 읽는 법
      </h2>
      <dl className="mt-3 divide-y border-y">
        {SCORE_LABELS.map((label, score) => ({ label, score }))
          .reverse()
          .map(({ label, score }) => (
            <div key={score} className="flex items-baseline gap-3 py-2">
              <dt className="w-5 shrink-0 text-lg font-bold text-score tabular-nums dark:[text-shadow:0_0_12px_color-mix(in_oklab,var(--score)_35%,transparent)]">
                {score}
                <span className="sr-only">점</span>
              </dt>
              <dd className="text-sm text-muted-foreground">{label}</dd>
            </div>
          ))}
      </dl>
    </section>
  )
}

function SectionHead({ id, title, note }: { id: string; title: string; note?: string | null }) {
  return (
    <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
      <h2 id={id} className="text-xl font-bold tracking-tight">
        {title}
      </h2>
      {note ? <p className="text-[13px] text-muted-foreground">{note}</p> : null}
    </div>
  )
}
