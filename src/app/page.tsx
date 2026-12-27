import { ChevronDown } from "lucide-react"
import Link from "next/link"
import { Suspense } from "react"
import { CategoryTiles, RegionRows, RegionTiles } from "@/components/browse"
import { HeroTitle } from "@/components/hero-title"
import { MoreRegions } from "@/components/more-regions"
import { RestaurantList } from "@/components/restaurant-list"
import { SearchForm } from "@/components/search-form"
import { ListSkeleton, LoadingPage, Skeleton } from "@/components/skeleton"
import { SCORE_LABELS } from "@/config/rating"
import { browseCounts, getCategories, homePicks } from "@/lib/data"
import { exposureOf } from "@/lib/exposure"
import { getI18n } from "@/lib/i18n/server"
import { getTheme } from "@/lib/theme"
import { cn } from "@/lib/utils"

const BIG_REGIONS = 6

/**
 * 홈: 검색 포털 (2026-12-11). 검색 → 동네로 찾기 → 종류로 찾기 → 점수 높은 가게·첫 평가를 기다리는 가게.
 * 검색 면은 바로 그리고, DB를 읽는 아래쪽은 불러오는 동안 뼈대를 보인다.
 * (loading.tsx 대신 Suspense: loading.tsx는 하위 화면까지 덮어 없는 가게·운영자 화면이 404 대신 200을 돌려준다)
 */
export default function HomePage() {
  return (
    <div className="mx-auto max-w-6xl px-4 pt-5 pb-16 md:px-6 md:pt-8">
      {/* 첫 화면: 글과 검색은 바탕 위에, 상자는 점수 읽는 법(행선지 판) 하나에만 */}
      <section className="pt-3 md:pt-8 lg:grid lg:grid-cols-[minmax(0,1fr)_19rem] lg:items-center lg:gap-16 lg:pt-10">
        <div>
          <HeroTitle className="max-w-2xl" />
          <p lang="en" className="mt-3 max-w-prose text-[15px] text-muted-foreground md:mt-4 md:text-base">
            The value of taste.
          </p>
          <div className="mt-6 max-w-2xl md:mt-8">
            <SearchForm />
          </div>
          <ScoreScaleCompact />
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
  const [theme, { t, tx, locale }] = await Promise.all([getTheme(), getI18n()])
  const [{ top, unrated }, counts, categories] = await Promise.all([homePicks(theme), browseCounts(), getCategories()])
  const total = counts.regions.reduce((sum, r) => sum + r.count, 0)
  // 밤·낮 테마별 노출 (사용자 요청 2026-12-16): "종류로 찾기"는 많이 → 빼기 순 (같으면 정해 둔 순서), 빼기도 남긴다
  const level = new Map(categories.filter((c) => c.parent_id === null).map((c) => [c.name, exposureOf(c, theme)]))
  const byExposure = [...counts.categories].sort((a, b) => (level.get(b.name) ?? 2) - (level.get(a.name) ?? 2))
  const featured = categories.filter((c) => c.parent_id === null && exposureOf(c, theme) === 3).map((c) => c.name)
  // 한국어는 조사(을/를)까지 붙이고, 다른 언어는 그 언어의 쉼표로 잇는다
  const names = locale === "ko" ? withObject(featured.join("·")) : featured.map(tx).join(locale === "ja" || locale === "zh" ? "、" : ", ")
  const topNote = featured.length ? t(theme === "night" ? "밤에는 {names} 더 많이 보여 줍니다" : "낮에는 {names} 더 많이 보여 줍니다", { names }) : null
  const bigRegions = counts.regions.slice(0, BIG_REGIONS)
  const otherRegions = counts.regions.slice(BIG_REGIONS)

  return (
    <>
      <section aria-labelledby="regions-heading" className="mt-12 md:mt-16">
        <SectionHead id="regions-heading" title={t("동네로 찾기")} note={total ? t("영업 중인 가게 {n}곳", { n: total }) : null} />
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
            {t("아직 등록된 가게가 없습니다.")}{" "}
            <Link href="/add" className="font-medium text-foreground underline underline-offset-4">
              {t("가게 등록하기")}
            </Link>
          </p>
        )}
      </section>

      {counts.categories.length ? (
        <section aria-labelledby="categories-heading" className="mt-12 md:mt-16">
          <SectionHead id="categories-heading" title={t("종류로 찾기")} />
          <CategoryTiles items={byExposure} />
        </section>
      ) : null}

      <div className="mt-12 grid grid-cols-1 gap-12 md:mt-16 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:gap-10">
        <section aria-labelledby="top-heading">
          <SectionHead id="top-heading" title={t("점수 높은 가게")} note={topNote} />
          {top.length ? (
            <RestaurantList items={top} />
          ) : (
            <p className="rounded-xl border border-dashed px-4 py-6 text-center text-[15px] text-muted-foreground">
              {t("아직 평가가 없습니다. 아는 가게를 찾아 첫 평가를 남겨 주세요.")}
            </p>
          )}
        </section>

        <section aria-labelledby="unrated-heading">
          <SectionHead id="unrated-heading" title={t("첫 평가를 기다리는 가게")} />
          {unrated.length ? (
            <RestaurantList items={unrated} score={false} />
          ) : (
            <p className="text-[15px] text-muted-foreground">{t("평가 없는 가게가 없습니다.")}</p>
          )}
          <p className="mt-4 text-[15px]">
            {t("찾는 가게가 없나요?")}{" "}
            <Link
              href="/add"
              className="inline-flex min-h-11 items-center font-medium underline underline-offset-4 transition-colors duration-150 hover:text-muted-foreground"
            >
              {t("가게 등록하기")}
            </Link>
          </p>
        </section>
      </div>
    </>
  )
}

/**
 * 넓은 화면의 첫 화면 오른쪽: 점수 0~5의 뜻을 정류장 행선지 판처럼. 점수 숫자만 강조색 (평가 화면의 문구와 같다).
 * 첫 화면에서 상자는 이것 하나다.
 */
async function ScoreScale() {
  const { t } = await getI18n()
  return (
    <section aria-labelledby="scale-heading" className="hidden rounded-xl border bg-card px-5 pt-4 pb-2 lg:block">
      <h2 id="scale-heading" className="text-[15px] font-semibold">
        {t("점수 읽는 법")}
      </h2>
      <ScaleRows className="mt-2" />
    </section>
  )
}

/** 폰·태블릿: 첫 화면을 밀어내지 않게 접어 두되, 접힌 줄에도 점수 0~5를 강조색으로 켜 둔다. */
async function ScoreScaleCompact() {
  const { t } = await getI18n()
  return (
    <details className="group mt-4 rounded-xl border bg-card lg:hidden">
      <summary className="flex min-h-12 cursor-pointer list-none items-center gap-3 rounded-xl px-4 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none [&::-webkit-details-marker]:hidden">
        <span className="text-[15px] font-semibold">{t("점수 읽는 법")}</span>
        <span className="text-lg font-bold text-score tabular-nums dark:[text-shadow:0_0_12px_color-mix(in_oklab,var(--score)_35%,transparent)]">
          0~5
        </span>
        <ChevronDown
          aria-hidden
          className="ml-auto size-5 text-muted-foreground transition-transform duration-200 ease-out-soft group-open:rotate-180 motion-reduce:transition-none"
        />
      </summary>
      <ScaleRows className="border-t px-4 pb-1" />
    </details>
  )
}

async function ScaleRows({ className }: { className?: string }) {
  const { t } = await getI18n()
  return (
    <dl className={cn("divide-y", className)}>
      {SCORE_LABELS.map((label, score) => ({ label, score }))
        .reverse()
        .map(({ label, score }) => (
          <div key={score} className="flex items-center gap-4 py-2.5">
            <dt className="w-5 shrink-0 text-2xl leading-none font-bold text-score tabular-nums dark:[text-shadow:0_0_14px_color-mix(in_oklab,var(--score)_40%,transparent)]">
              {score}
              <span className="sr-only">{t("점")}</span>
            </dt>
            <dd className="text-[15px] leading-snug">{t(label)}</dd>
          </div>
        ))}
    </dl>
  )
}

/** 낱말 + 을/를 (마지막 글자에 받침이 있으면 을) */
function withObject(word: string) {
  const code = word.charCodeAt(word.length - 1) - 0xac00
  return word + (code >= 0 && code < 11172 && code % 28 !== 0 ? "을" : "를")
}

/** 구획 제목: 위에 1px 선을 그어 정류장 안내판처럼 칸을 나눈다. */
function SectionHead({ id, title, note }: { id: string; title: string; note?: string | null }) {
  return (
    <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-t pt-4">
      <h2 id={id} className="text-xl font-bold tracking-tight md:text-[28px] md:leading-snug">
        {title}
      </h2>
      {note ? <p className="text-[13px] text-muted-foreground">{note}</p> : null}
    </div>
  )
}
