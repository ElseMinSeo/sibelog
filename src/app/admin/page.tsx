import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { Button } from "@/components/ui/button"
import { isAdmin, requireUserId } from "@/lib/auth"
import { formatDate } from "@/lib/rating/format"
import { createAdminClient } from "@/lib/supabase/admin"
import { restaurantPath } from "@/lib/url"
import { recomputeScores, resolveReport, setReviewHidden } from "./actions"
import { MergeForm } from "./merge-form"

export const metadata: Metadata = { title: "운영자", robots: { index: false } }

// 운영자 화면: 가게 합치기, 평가 숨기기, 신고 목록 (SPEC §8 "이 세 개면 충분")
export default async function AdminPage() {
  await requireUserId("/admin")
  if (!(await isAdmin())) notFound() // 운영자 화면이 있다는 것도 알리지 않는다

  const admin = createAdminClient()
  const [reportsRes, reviewsRes] = await Promise.all([
    admin.from("reports").select("id, target_type, target_id, reason, created_at").eq("status", "open").order("created_at").limit(50),
    admin
      .from("reviews")
      .select("id, taste_score, comment, is_valid, is_hidden, updated_at, users(nickname), restaurants(name, slug)")
      .order("updated_at", { ascending: false })
      .limit(30),
  ])
  if (reportsRes.error) throw reportsRes.error
  if (reviewsRes.error) throw reviewsRes.error
  const reports = reportsRes.data
  const reviews = reviewsRes.data

  // 신고된 평가·가게의 내용을 같이 보여 준다
  const reviewIds = reports.filter((r) => r.target_type === "review").map((r) => Number(r.target_id))
  const restaurantIds = reports.filter((r) => r.target_type === "restaurant").map((r) => Number(r.target_id))
  const [reportedReviews, reportedRestaurants] = await Promise.all([
    reviewIds.length
      ? admin.from("reviews").select("id, taste_score, comment, is_hidden, restaurants(name, slug)").in("id", reviewIds)
      : Promise.resolve({ data: [] }),
    restaurantIds.length ? admin.from("restaurants").select("id, name, slug").in("id", restaurantIds) : Promise.resolve({ data: [] }),
  ])
  const reviewById = new Map((reportedReviews.data ?? []).map((r) => [r.id, r]))
  const restaurantById = new Map((reportedRestaurants.data ?? []).map((r) => [r.id, r]))

  return (
    <div className="mx-auto max-w-3xl px-4 pt-6 pb-16">
      <h1 className="text-2xl font-bold tracking-tight">운영자</h1>

      <section aria-labelledby="reports" className="mt-8">
        <h2 id="reports" className="text-lg font-bold">
          신고 목록 <span className="font-normal text-muted-foreground">({reports.length}건 처리 전)</span>
        </h2>
        {reports.length === 0 ? (
          <p className="mt-2 text-[15px] text-muted-foreground">처리할 신고가 없습니다.</p>
        ) : (
          <ul className="mt-2 divide-y rounded-xl border bg-card">
            {reports.map((rep) => {
              const review = rep.target_type === "review" ? reviewById.get(Number(rep.target_id)) : undefined
              const restaurant = rep.target_type === "restaurant" ? restaurantById.get(Number(rep.target_id)) : undefined
              return (
                <li key={rep.id} className="space-y-2 p-4">
                  <p className="text-sm text-muted-foreground">
                    {rep.target_type === "review" ? "평가 신고" : rep.target_type === "restaurant" ? "가게 정정 요청" : "사용자 신고"} ·{" "}
                    {formatDate(rep.created_at)}
                  </p>
                  <p className="text-[15px] break-words">{rep.reason}</p>
                  {review ? (
                    <p className="rounded-lg bg-muted p-3 text-sm break-words">
                      {review.restaurants?.name} · {review.taste_score}점{review.comment ? ` · ${review.comment}` : ""}
                      {review.is_hidden ? " (숨김)" : ""}
                    </p>
                  ) : null}
                  {restaurant ? (
                    <Link href={restaurantPath(restaurant.slug)} className="text-sm font-medium underline underline-offset-4">
                      {restaurant.name} ({restaurant.id}번)
                    </Link>
                  ) : null}
                  <div className="flex flex-wrap gap-2">
                    {review && !review.is_hidden ? (
                      <form action={setReviewHidden}>
                        <input type="hidden" name="reviewId" value={review.id} />
                        <input type="hidden" name="hidden" value="1" />
                        <Button type="submit" variant="outline" size="touch">
                          이 평가 숨기기
                        </Button>
                      </form>
                    ) : null}
                    <form action={resolveReport}>
                      <input type="hidden" name="reportId" value={rep.id} />
                      <Button type="submit" variant="outline" size="touch">
                        처리 완료
                      </Button>
                    </form>
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </section>

      <section aria-labelledby="merge" className="mt-10">
        <h2 id="merge" className="text-lg font-bold">
          가게 합치기
        </h2>
        <p className="mt-1 mb-3 text-[15px] text-muted-foreground">같은 가게가 두 번 등록됐을 때. 없앨 가게의 평가가 남길 가게로 옮겨집니다.</p>
        <MergeForm />
      </section>

      <section aria-labelledby="recent" className="mt-10">
        <h2 id="recent" className="text-lg font-bold">
          최근 평가 30개
        </h2>
        <p className="mt-1 text-[15px] text-muted-foreground">숨긴 평가는 목록에서만 빠지고 점수에는 남습니다. &lsquo;무효&rsquo;는 운영자에게만 보입니다.</p>
        <ul className="mt-2 divide-y rounded-xl border bg-card">
          {reviews.map((v) => (
            <li key={v.id} className="flex items-start gap-3 p-4">
              <div className="min-w-0 flex-1 text-[15px]">
                <p>
                  {v.restaurants ? (
                    <Link href={restaurantPath(v.restaurants.slug)} className="font-medium underline-offset-4 hover:underline">
                      {v.restaurants.name}
                    </Link>
                  ) : (
                    "내려간 가게"
                  )}{" "}
                  · <span className="font-bold tabular-nums">{v.taste_score}점</span>
                  {v.is_valid ? "" : <span className="text-muted-foreground"> · 무효</span>}
                  {v.is_hidden ? <span className="text-muted-foreground"> · 숨김</span> : ""}
                </p>
                {v.comment ? <p className="text-sm break-words">{v.comment}</p> : null}
                <p className="text-[13px] text-muted-foreground">
                  {v.users?.nickname} · {formatDate(v.updated_at)} · 평가 {v.id}번
                </p>
              </div>
              <form action={setReviewHidden}>
                <input type="hidden" name="reviewId" value={v.id} />
                <input type="hidden" name="hidden" value={v.is_hidden ? "0" : "1"} />
                <Button type="submit" variant="outline" size="touch">
                  {v.is_hidden ? "다시 보이기" : "숨기기"}
                </Button>
              </form>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="recompute" className="mt-10">
        <h2 id="recompute" className="text-lg font-bold">
          점수 다시 계산
        </h2>
        <p className="mt-1 mb-3 text-[15px] text-muted-foreground">
          매일 밤 03시에 저절로 합니다. 설정값(BAYES_C)을 바꾼 뒤 바로 반영하고 싶을 때만 누르세요.
        </p>
        <form action={recomputeScores}>
          <Button type="submit" variant="outline" size="touch">
            지금 다시 계산하기
          </Button>
        </form>
      </section>
    </div>
  )
}
