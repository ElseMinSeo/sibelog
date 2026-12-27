import type { Metadata } from "next"
import { ReceiptText } from "lucide-react"
import { DistributionBars, ScoreValue } from "@/components/score"
import { getUserId } from "@/lib/auth"
import { getMyReview, getReviews, getTagCounts, getTags, REVIEW_MAX_PAGES, REVIEW_PAGE, type RestaurantDetail } from "@/lib/data"
import { MoreLink } from "@/components/more-link"
import { getI18n } from "@/lib/i18n/server"
import { formatPercent, formatScore, priceBandLabel, scoreLabel } from "@/lib/rating/format"
import { splitTagCounts, tagsForRestaurant } from "@/lib/rating/tags"
import { kakaoMapUrl, restaurantPath } from "@/lib/url"
import { SCORE_SCHEDULE } from "@/config/rating"
import { TIER_NAMES, TIERS_ENABLED } from "@/config/tiers"
import { KAKAO_MAP_KEY, PUBLIC_DATA_CREDIT, SITE_NAME } from "@/config/site"
import { DetailToolbar } from "./detail-toolbar"
import { ReceiptPanel } from "./receipt-panel"
import { ReportDialog } from "./report-dialog"
import { RestaurantMap } from "./restaurant-map"
import { ReviewSheet } from "./review-sheet"
import { ViewBeacon } from "./view-beacon"

export async function restaurantMetadata(r: RestaurantDetail, opts: { index: boolean }): Promise<Metadata> {
  const { t, tx, dec, name: toName, place, locale } = await getI18n()
  const name = toName(r.name)
  const score = formatScore(r.score.bayesian)
  const title = `${name} (${[place(r.region), tx(r.categories?.name ?? "")].join(locale === "ko" ? " " : ", ")})`
  const description = score
    ? t("{name} 맛 점수 {score}점, 유효한 평가 {n}개. {address}", { name, score: dec(score), n: r.score.reviewCount, address: r.address })
    : t("{name}: 아직 평가가 없습니다. {address}", { name, address: r.address })
  return {
    title,
    description,
    alternates: { canonical: restaurantPath(r.slug) },
    openGraph: { title: `${title} | ${t(SITE_NAME)}`, description, type: "website" },
    robots: opts.index ? undefined : { index: false },
  }
}

export async function RestaurantView({
  restaurant: r,
  openReview,
  reviewPages = 1,
}: {
  restaurant: RestaurantDetail
  openReview: boolean
  reviewPages?: number
}) {
  const [userId, { t, tx, rich, date, nick, name: toName, place }] = await Promise.all([getUserId(), getI18n()])
  const name = toName(r.name)
  const [{ rows: reviews, total: reviewTotal, verified: verifiedTotal }, tagCounts, allTags, myReview] = await Promise.all([
    getReviews(r.id, reviewPages),
    getTagCounts(r.id),
    getTags(),
    userId ? getMyReview(userId, r.id) : Promise.resolve(null),
  ])
  const path = restaurantPath(r.slug)
  const counts = splitTagCounts(tagCounts)
  const tagLabel = new Map(allTags.map((tag) => [tag.id, tx(tag.label)]))
  const picker = tagsForRestaurant(allTags, { categoryId: r.category_id, parentId: r.categories?.parent_id ?? null })
  const revisit = formatPercent(r.score.revisitRate)
  const area = r.district === r.region ? place(r.district) : `${place(r.district)} ${place(r.region)}`
  const meta = [tx(r.categories?.name ?? ""), tx(priceBandLabel(r.price_band)), area]
  const closed = r.business_status === "closed"
  const rated = formatScore(r.score.bayesian) !== null && r.score.reviewCount > 0

  return (
    <div className="mx-auto max-w-6xl px-4 pt-3 pb-16 md:px-6 md:pt-6">
      <DetailToolbar title={name} path={path} />
      <ViewBeacon restaurantId={r.id} />
      <div className="md:grid md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] md:gap-10 lg:gap-14">
        <div className="md:sticky md:top-20 md:self-start">
          <h1 className="text-2xl leading-snug font-bold tracking-tight text-balance md:text-[28px]">{name}</h1>
          <p className="mt-1 text-[15px] text-muted-foreground">{meta.filter(Boolean).join(" · ")}</p>
          <p className="mt-0.5 text-sm text-muted-foreground">
            <span lang="ko">{r.address}</span>
            {r.branch_of ? ` · ${t("{brand} 지점", { brand: toName(r.branch_of) })}` : ""}
          </p>
          {closed ? (
            <p role="status" className="mt-3 rounded-lg border px-3 py-2 text-[15px]">
              <strong className="font-semibold">{t("폐업한 가게입니다.")}</strong> {t("새 평가는 받지 않고, 지난 평가는 남겨 둡니다.")}
            </p>
          ) : null}

          {rated ? (
            <section aria-label={t("맛 점수와 분포")} className="mt-5 flex items-center gap-5 rounded-xl border bg-card p-4">
              <div className="w-28 shrink-0">
                <ScoreValue score={r.score.bayesian} reviewCount={r.score.reviewCount} />
                {revisit ? (
                  <p className="mt-4 text-sm leading-snug text-muted-foreground">
                    {t("다시 갈 생각")}
                    <br />
                    <span className="text-base font-bold text-foreground tabular-nums">{revisit}</span>
                  </p>
                ) : null}
              </div>
              <div className="min-w-0 flex-1">
                <DistributionBars dist={r.score.dist} label={t("맛 점수 분포 (유효한 평가)")} />
              </div>
            </section>
          ) : (
            // 평가 전 가게가 대부분이라 0으로 찬 빈 막대 대신 한 줄로 알린다.
            // 평가는 있는데 점수가 없으면(아직 주간 계산 전이거나 유효한 평가가 없음) 언제 매기는지 적어,
            // 아래 "평가 N개"와 어긋나 보이지 않게 한다. 어느 쪽인지는 말하지 않는다 (무효 판정은 알리지 않는다).
            <section aria-label={t("맛 점수")} className="mt-5 rounded-xl border bg-card p-4">
              <p className="text-xl font-bold">{t("아직 평가 없음")}</p>
              <p className="mt-1 text-sm text-muted-foreground">
                {reviews.length
                  ? t("유효한 평가를 모아 {when}에 점수를 매깁니다.", { when: t(SCORE_SCHEDULE) })
                  : t("평가가 쌓이면 맛 점수와 분포가 여기에 나옵니다.")}
              </p>
            </section>
          )}
          {rated ? <p className="mt-2 text-sm text-muted-foreground">{t("점수는 {when}에 새로 매깁니다.", { when: t(SCORE_SCHEDULE) })}</p> : null}

          {counts.taste.length ? (
            <section aria-labelledby="taste-tags" className="mt-6">
              <h2 id="taste-tags" className="text-[15px] font-semibold">
                {t("자주 나온 맛 태그")}
              </h2>
              <TagCountList items={counts.taste} />
            </section>
          ) : null}
          {counts.other.length ? (
            <section aria-labelledby="other-tags" className="mt-5">
              <h2 id="other-tags" className="text-[15px] font-semibold">
                {t("맛 말고")} <span className="font-normal text-muted-foreground">{t("(점수에 안 들어갑니다)")}</span>
              </h2>
              <TagCountList items={counts.other} />
            </section>
          ) : null}

          {closed ? null : (
            <ReviewSheet
              restaurant={{ id: r.id, name, path }}
              tags={picker}
              myReview={
                myReview
                  ? {
                      taste_score: myReview.taste_score,
                      value_score: myReview.value_score,
                      revisit_intent: myReview.revisit_intent,
                      comment: myReview.comment,
                      tagIds: myReview.review_tags.map((tag) => tag.tag_id),
                    }
                  : null
              }
              loggedIn={Boolean(userId)}
              defaultOpen={openReview}
            />
          )}
          {myReview ? <ReceiptPanel restaurantId={r.id} receipt={myReview.receipt} /> : null}
          {/* 위치는 점수 다음 (사람들은 점수를 보러 온다) */}
          <section aria-labelledby="location-heading" className="mt-8">
            <h2 id="location-heading" className="text-[15px] font-semibold">
              {t("위치")}
            </h2>
            {KAKAO_MAP_KEY && r.lat !== null && r.lng !== null ? (
              <div className="mt-2">
                <RestaurantMap appKey={KAKAO_MAP_KEY} lat={r.lat} lng={r.lng} name={name} />
              </div>
            ) : null}
            <a
              href={kakaoMapUrl(r)}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-2 inline-flex min-h-11 items-center text-sm font-medium underline underline-offset-4 transition-colors duration-150 hover:text-foreground/80 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
            >
              {t("카카오맵에서 보기")}
              <span className="sr-only"> {t("(새 창)")}</span>
            </a>
          </section>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-x-4 border-t pt-2">
            {r.source === "public_data" ? <p className="py-2 text-[13px] text-muted-foreground">{t(PUBLIC_DATA_CREDIT)}</p> : null}
            <ReportDialog targetType="restaurant" targetId={r.id} label={t("가게 정보 정정 요청")} title={t("가게 정보 정정 요청")} loggedIn={Boolean(userId)} />
          </div>
        </div>

        <section aria-labelledby="reviews-heading" className="mt-8 md:mt-0">
          <h2 id="reviews-heading" className="text-lg font-bold">
            {rich("평가 {n}개", { n: reviewTotal }, { n: (n) => <span className="tabular-nums">{n}</span> })}
            {verifiedTotal ? (
              <span className="ml-2 text-[15px] font-normal text-muted-foreground">
                <span className="sr-only">, </span>
                {rich("영수증 인증 {n}개", { n: verifiedTotal }, { n: (n) => <span className="tabular-nums">{n}</span> })}
              </span>
            ) : null}
          </h2>
          {reviews.length === 0 ? (
            <p className="mt-3 rounded-xl border border-dashed px-4 py-8 text-center text-[15px] text-muted-foreground">
              {/* 점수는 있는데 목록이 비었다면 운영자가 내린 평가만 남은 것 (숨긴 평가도 유효하면 점수에 남는다) */}
              {r.score.reviewCount > 0
                ? t("운영자가 목록에서 내린 평가만 있습니다. 점수에는 그대로 남습니다.")
                : closed
                  ? t("남은 평가가 없습니다.")
                  : t("아직 평가가 없습니다. 첫 평가를 남겨 주세요.")}
            </p>
          ) : (
            <ul className="mt-2 divide-y">
              {reviews.map((v) => (
                // 목록 줄처럼 점수는 왼쪽 고정 칸에: 평가가 많아도 점수가 한 세로줄에 선다
                <li key={v.id} className="flex gap-4 pt-4 pb-1">
                  <p className="w-11 shrink-0 text-xl leading-7 font-bold tabular-nums">
                    {v.taste_score}
                    <span className="text-[15px] font-semibold">{t("점")}</span>
                  </p>
                  <div className="min-w-0 flex-1">
                    <p className="text-[15px] leading-7 font-semibold">
                      {tx(scoreLabel(v.taste_score))}
                      {v.receipt_verified ? (
                        <span className="ml-2 inline-flex items-center gap-1 border px-1.5 align-[1px] text-[12px] leading-5 font-medium text-muted-foreground">
                          <ReceiptText aria-hidden className="size-3" />
                          {t("영수증 인증")}
                        </span>
                      ) : null}
                    </p>
                    {v.review_tags.length ? (
                      <p className="text-sm text-muted-foreground">
                        {v.review_tags
                          .map((tag) => tagLabel.get(tag.tag_id))
                          .filter(Boolean)
                          .join(" · ")}
                      </p>
                    ) : null}
                    {v.comment ? <p className="mt-1 max-w-prose text-[15px] break-words">{v.comment}</p> : null}
                    <div className="flex items-center gap-1 text-[13px] text-muted-foreground">
                      <span className="py-3">
                        {nick(v.users?.nickname ?? "평가자")}
                        {/* 등급은 공개한다 (TIERS.md §9). 막 가입한 입문은 이름을 붙이지 않는다 */}
                        {TIERS_ENABLED && v.users && v.users.tier >= 2 ? ` · ${t(TIER_NAMES[v.users.tier])}` : ""} · {date(v.updated_at)}
                        {v.revisit_intent === null ? "" : ` · ${t(v.revisit_intent ? "다시 갈 생각 있음" : "다시 갈 생각 없음")}`}
                      </span>
                      {v.user_id !== userId ? (
                        <span className="ml-auto">
                          <ReportDialog targetType="review" targetId={v.id} label={t("신고")} title={t("이 평가 신고하기")} loggedIn={Boolean(userId)} />
                        </span>
                      ) : null}
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
          {/* 평가 시트가 열린 화면(/review)에서는 숨긴다: 누르면 시트가 닫히고 쓰던 내용이 사라진다 */}
          {openReview ? null : (
            <MoreLink
              href={`${path}?reviews=${reviewPages + 1}`}
              shown={reviews.length}
              total={reviewTotal}
              step={REVIEW_PAGE}
              unit="개"
              atMax={reviewPages >= REVIEW_MAX_PAGES}
              narrowHint={t("최근 평가를 여기까지 보여 줍니다.")}
            />
          )}
        </section>
      </div>
    </div>
  )
}

async function TagCountList({ items }: { items: { tag_id: number; label: string; count: number }[] }) {
  const { tx, num } = await getI18n()
  return (
    <ul className="mt-2 flex flex-wrap gap-1.5">
      {items.map((tag) => (
        <li key={tag.tag_id} className="rounded-md bg-accent px-2.5 py-1 text-sm">
          {tx(tag.label)} <span className="text-muted-foreground tabular-nums">{num(tag.count)}</span>
        </li>
      ))}
    </ul>
  )
}
