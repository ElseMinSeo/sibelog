import type { Metadata } from "next"
import { DistributionBars, ScoreValue } from "@/components/score"
import { getUserId } from "@/lib/auth"
import { getMyReview, getReviews, getTagCounts, getTags, type RestaurantDetail } from "@/lib/data"
import { formatDate, formatPercent, formatScore, priceBandLabel, scoreLabel } from "@/lib/rating/format"
import { splitTagCounts, tagsForRestaurant } from "@/lib/rating/tags"
import { kakaoMapUrl, restaurantPath } from "@/lib/url"
import { KAKAO_MAP_KEY, PUBLIC_DATA_CREDIT, SITE_NAME } from "@/config/site"
import { DetailToolbar } from "./detail-toolbar"
import { ReportDialog } from "./report-dialog"
import { RestaurantMap } from "./restaurant-map"
import { ReviewSheet } from "./review-sheet"

export function restaurantMetadata(r: RestaurantDetail, opts: { index: boolean }): Metadata {
  const category = r.categories?.name ?? ""
  const score = formatScore(r.score.bayesian)
  const title = `${r.name} (${r.region} ${category})`
  const description = score
    ? `${r.name} 맛 점수 ${score}점, 유효한 평가 ${r.score.reviewCount}개. ${r.address}`
    : `${r.name}: 아직 평가가 없습니다. ${r.address}`
  return {
    title,
    description,
    alternates: { canonical: restaurantPath(r.slug) },
    openGraph: { title: `${title} | ${SITE_NAME}`, description, type: "website" },
    robots: opts.index ? undefined : { index: false },
  }
}

export async function RestaurantView({ restaurant: r, openReview }: { restaurant: RestaurantDetail; openReview: boolean }) {
  const userId = await getUserId()
  const [reviews, tagCounts, allTags, myReview] = await Promise.all([
    getReviews(r.id),
    getTagCounts(r.id),
    getTags(),
    userId ? getMyReview(userId, r.id) : Promise.resolve(null),
  ])
  const path = restaurantPath(r.slug)
  const counts = splitTagCounts(tagCounts)
  const tagLabel = new Map(allTags.map((t) => [t.id, t.label]))
  const picker = tagsForRestaurant(allTags, { categoryId: r.category_id, parentId: r.categories?.parent_id ?? null })
  const revisit = formatPercent(r.score.revisitRate)
  const meta = [r.categories?.name, priceBandLabel(r.price_band), r.district === r.region ? r.district : `${r.district} ${r.region}`]
  const closed = r.business_status === "closed"

  return (
    <div className="mx-auto max-w-6xl px-4 pt-3 pb-16 md:px-6 md:pt-6">
      <DetailToolbar title={r.name} path={path} />
      <div className="md:grid md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] md:gap-10 lg:gap-14">
        <div className="md:sticky md:top-20 md:self-start">
          <h1 className="text-2xl leading-snug font-bold tracking-tight text-balance md:text-[28px]">{r.name}</h1>
          <p className="mt-1 text-[15px] text-muted-foreground">{meta.filter(Boolean).join(" · ")}</p>
          <p className="mt-0.5 text-sm text-muted-foreground">
            {r.address}
            {r.branch_of ? ` · ${r.branch_of} 지점` : ""}
          </p>
          {closed ? (
            <p role="status" className="mt-3 rounded-lg border px-3 py-2 text-[15px]">
              <strong className="font-semibold">폐업한 가게입니다.</strong> 새 평가는 받지 않고, 지난 평가는 남겨 둡니다.
            </p>
          ) : null}

          <section aria-label="맛 점수와 분포" className="mt-5 flex gap-5 rounded-xl bg-muted p-4">
            <div className="w-28 shrink-0">
              <ScoreValue score={r.score.bayesian} reviewCount={r.score.reviewCount} />
              {revisit ? (
                <p className="mt-4 text-sm leading-snug text-muted-foreground">
                  다시 갈 생각
                  <br />
                  <span className="text-base font-bold text-foreground tabular-nums">{revisit}</span>
                </p>
              ) : null}
            </div>
            <div className="min-w-0 flex-1 self-center">
              <DistributionBars dist={r.score.dist} label="맛 점수 분포 (유효한 평가)" />
            </div>
          </section>

          {counts.taste.length ? (
            <section aria-labelledby="taste-tags" className="mt-6">
              <h2 id="taste-tags" className="text-[15px] font-semibold">
                자주 나온 맛 태그
              </h2>
              <TagCountList items={counts.taste} />
            </section>
          ) : null}
          {counts.other.length ? (
            <section aria-labelledby="other-tags" className="mt-5">
              <h2 id="other-tags" className="text-[15px] font-semibold">
                맛 말고 <span className="font-normal text-muted-foreground">(점수에 안 들어갑니다)</span>
              </h2>
              <TagCountList items={counts.other} />
            </section>
          ) : null}

          {closed ? null : (
            <ReviewSheet
              restaurant={{ id: r.id, name: r.name, path }}
              tags={picker}
              myReview={
                myReview
                  ? {
                      taste_score: myReview.taste_score,
                      value_score: myReview.value_score,
                      revisit_intent: myReview.revisit_intent,
                      comment: myReview.comment,
                      tagIds: myReview.review_tags.map((t) => t.tag_id),
                    }
                  : null
              }
              loggedIn={Boolean(userId)}
              defaultOpen={openReview}
            />
          )}
          <div className="mt-2">
            <ReportDialog targetType="restaurant" targetId={r.id} label="가게 정보 정정 요청" title="가게 정보 정정 요청" loggedIn={Boolean(userId)} />
          </div>

          {/* 위치는 점수 다음 (사람들은 점수를 보러 온다) */}
          <section aria-label="위치" className="mt-4">
            {KAKAO_MAP_KEY && r.lat !== null && r.lng !== null ? (
              <RestaurantMap appKey={KAKAO_MAP_KEY} lat={r.lat} lng={r.lng} name={r.name} />
            ) : null}
            <a
              href={kakaoMapUrl(r)}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-2 inline-flex min-h-11 items-center text-sm font-medium underline underline-offset-4 transition-colors duration-150 hover:text-foreground/80 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
            >
              카카오맵에서 보기<span className="sr-only"> (새 창)</span>
            </a>
          </section>
          {r.source === "public_data" ? <p className="mt-2 text-[13px] text-muted-foreground">{PUBLIC_DATA_CREDIT}</p> : null}
        </div>

        <section aria-labelledby="reviews-heading" className="mt-8 md:mt-0">
          <h2 id="reviews-heading" className="text-lg font-bold">
            평가 {reviews.length}개
          </h2>
          {reviews.length === 0 ? (
            <p className="mt-3 rounded-xl border border-dashed px-4 py-8 text-center text-[15px] text-muted-foreground">
              {closed ? "남은 평가가 없습니다." : "아직 평가가 없습니다. 첫 평가를 남겨 주세요."}
            </p>
          ) : (
            <ul className="mt-2 divide-y">
              {reviews.map((v) => (
                // 목록 줄처럼 점수는 왼쪽 고정 칸에: 평가가 많아도 점수가 한 세로줄에 선다
                <li key={v.id} className="flex gap-4 pt-4 pb-1">
                  <p className="w-11 shrink-0 text-xl leading-7 font-bold tabular-nums">
                    {v.taste_score}
                    <span className="text-[15px] font-semibold">점</span>
                  </p>
                  <div className="min-w-0 flex-1">
                    <p className="text-[15px] leading-7 font-semibold">{scoreLabel(v.taste_score)}</p>
                    {v.review_tags.length ? (
                      <p className="text-sm">
                        {v.review_tags
                          .map((t) => tagLabel.get(t.tag_id))
                          .filter(Boolean)
                          .join(" · ")}
                      </p>
                    ) : null}
                    {v.comment ? <p className="mt-1.5 max-w-prose text-[15px] break-words">{v.comment}</p> : null}
                    <div className="flex items-center gap-1 text-[13px] text-muted-foreground">
                      <span className="py-3">
                        {v.users?.nickname ?? "평가자"} · {formatDate(v.updated_at)}
                        {v.revisit_intent === true ? " · 다시 갈 생각 있음" : v.revisit_intent === false ? " · 다시 갈 생각 없음" : ""}
                      </span>
                      {v.user_id !== userId ? (
                        <span className="ml-auto">
                          <ReportDialog targetType="review" targetId={v.id} label="신고" title="이 평가 신고하기" loggedIn={Boolean(userId)} />
                        </span>
                      ) : null}
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  )
}

function TagCountList({ items }: { items: { tag_id: number; label: string; count: number }[] }) {
  return (
    <ul className="mt-2 flex flex-wrap gap-1.5">
      {items.map((t) => (
        <li key={t.tag_id} className="rounded-full border px-3 py-1 text-sm">
          {t.label} <span className="text-muted-foreground tabular-nums">{t.count}</span>
        </li>
      ))}
    </ul>
  )
}
