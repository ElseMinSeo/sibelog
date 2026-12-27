import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { RECEIPT_REJECT_REASONS } from "@/config/rating"
import { TIER_NAMES, TIER_REASON_LABELS } from "@/config/tiers"
import { isAdmin, requireUserId } from "@/lib/auth"
import { EXPOSURE_LABELS, exposureOf, exposureQuotas } from "@/lib/exposure"
import { formatDate } from "@/lib/rating/format"
import { RECEIPT_FLAG_LABELS, receiptFlags } from "@/lib/receipt-flags"
import { RECEIPT_BUCKET } from "@/lib/receipt-store"
import { createAdminClient } from "@/lib/supabase/admin"
import { restaurantPath } from "@/lib/url"
import { decideReceipt, recomputeScores, resolveReport, saveExposure, setReviewHidden } from "./actions"
import { MergeForm } from "./merge-form"

export const metadata: Metadata = { title: "운영자", robots: { index: false } }

// 운영자 화면은 한국어만 있다 (다른 언어로 옮기지 않는다). 가게 합치기, 평가 숨기기, 신고 목록 (SPEC §8 "이 세 개면 충분")
export default async function AdminPage() {
  await requireUserId("/admin")
  if (!(await isAdmin())) notFound() // 운영자 화면이 있다는 것도 알리지 않는다

  const admin = createAdminClient()
  const [reportsRes, reviewsRes, receiptsRes, topsRes, tiersRes] = await Promise.all([
    admin.from("reports").select("id, target_type, target_id, reason, created_at").eq("status", "open").order("created_at").limit(50),
    admin
      .from("reviews")
      .select("id, taste_score, comment, is_valid, is_hidden, updated_at, users(nickname), restaurants(name, slug)")
      .order("updated_at", { ascending: false })
      .limit(30),
    admin
      .from("receipts")
      .select("id, image_path, visit_date, name_found, created_at, reviews(taste_score, comment, users(nickname), restaurants(name, slug, address))")
      .eq("status", "pending")
      .order("created_at")
      .limit(30),
    admin.from("categories").select("id, name, day_exposure, night_exposure").is("parent_id", null).order("sort_order"),
    admin.from("tier_history").select("id, from_tier, to_tier, reason, created_at, users(nickname)").order("created_at", { ascending: false }).limit(30),
  ])
  if (reportsRes.error) throw reportsRes.error
  if (reviewsRes.error) throw reviewsRes.error
  if (receiptsRes.error) throw receiptsRes.error
  if (topsRes.error) throw topsRes.error
  if (tiersRes.error) throw tiersRes.error
  const tops = topsRes.data
  // 옆에 보이는 "약 N곳": 점수 높은 가게 10곳 가운데 그 분류 몫 (모든 분류에 가게가 넉넉할 때)
  const quota = {
    day: exposureQuotas(tops.map((c) => exposureOf(c, "day")), 10),
    night: exposureQuotas(tops.map((c) => exposureOf(c, "night")), 10),
  }
  const receipts = receiptsRes.data
  // 비공개 버킷이라 10분짜리 서명 주소로만 본다
  const receiptPaths = receipts.flatMap((r) => (r.image_path ? [r.image_path] : []))
  const signed = receiptPaths.length ? (await admin.storage.from(RECEIPT_BUCKET).createSignedUrls(receiptPaths, 600)).data : null
  const receiptUrl = new Map((signed ?? []).flatMap((s) => (s.path && s.signedUrl ? [[s.path, s.signedUrl] as const] : [])))
  const flagsOf = await receiptFlags(admin, receipts.map((r) => r.id))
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
    <div lang="ko" className="mx-auto max-w-3xl px-4 pt-6 pb-16">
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

      <section aria-labelledby="receipts" className="mt-10">
        <h2 id="receipts" className="text-lg font-bold">
          영수증 확인 <span className="font-normal text-muted-foreground">({receipts.length}건 대기)</span>
        </h2>
        <p className="mt-1 text-[15px] text-muted-foreground">
          가게 이름과 날짜가 맞으면 인증합니다. 인증이든 거절이든 결정하면 사진은 지워집니다. &lsquo;살펴볼 점&rsquo;이 붙은 영수증은
          위조일 수 있어 바로 인증하지 않은 것입니다. 사진을 더 꼼꼼히 보세요.
        </p>
        {receipts.length === 0 ? (
          <p className="mt-2 text-[15px] text-muted-foreground">확인할 영수증이 없습니다.</p>
        ) : (
          <ul className="mt-2 divide-y rounded-xl border bg-card">
            {receipts.map((rc) => {
              const url = rc.image_path ? receiptUrl.get(rc.image_path) : undefined
              const place = rc.reviews?.restaurants
              const flags = flagsOf.get(rc.id) ?? []
              return (
                <li key={rc.id} className="space-y-3 p-4">
                  <p className="text-[15px]">
                    {place ? (
                      <Link href={restaurantPath(place.slug)} className="font-medium underline-offset-4 hover:underline">
                        {place.name}
                      </Link>
                    ) : (
                      "내려간 가게"
                    )}{" "}
                    · <span className="font-bold tabular-nums">{rc.reviews?.taste_score}점</span>
                  </p>
                  {place ? <p className="text-sm text-muted-foreground">{place.address}</p> : null}
                  <p className="text-[13px] text-muted-foreground">
                    {rc.reviews?.users?.nickname} · {formatDate(rc.created_at)}에 올림 · 글자 읽기:{" "}
                    {rc.name_found === null
                      ? "안 함"
                      : `가게 이름 ${rc.name_found ? "찾음" : "못 찾음"}, 날짜 ${rc.visit_date ?? "못 찾음"}`}
                  </p>
                  {flags.length ? (
                    <div className="text-[15px]">
                      <p className="font-bold text-destructive">살펴볼 점</p>
                      <ul className="mt-1 list-disc space-y-0.5 pl-5">
                        {flags.map((f) => (
                          <li key={f}>{RECEIPT_FLAG_LABELS[f] ?? f}</li>
                        ))}
                      </ul>
                    </div>
                  ) : null}
                  {url ? (
                    <a href={url} target="_blank" rel="noreferrer" className="block w-fit border">
                      {/* eslint-disable-next-line @next/next/no-img-element -- 10분짜리 서명 주소라 이미지 최적화를 거치지 않는다 */}
                      <img src={url} alt={`${place?.name ?? "가게"} 영수증 사진`} className="max-h-96 w-auto" />
                    </a>
                  ) : (
                    <p className="text-sm text-muted-foreground">사진을 불러오지 못했습니다.</p>
                  )}
                  <div className="flex flex-wrap items-end gap-3">
                    <form action={decideReceipt} className="flex flex-wrap items-end gap-2">
                      <input type="hidden" name="receiptId" value={rc.id} />
                      <input type="hidden" name="decision" value="verify" />
                      <div>
                        <label htmlFor={`visit-${rc.id}`} className="block text-sm font-medium">
                          영수증 날짜
                        </label>
                        <Input id={`visit-${rc.id}`} name="visitDate" type="date" defaultValue={rc.visit_date ?? ""} className="mt-1 h-11 text-base" />
                      </div>
                      <Button type="submit" size="touch">
                        인증하기
                      </Button>
                    </form>
                    <form action={decideReceipt} className="flex w-full flex-wrap items-end gap-2">
                      <input type="hidden" name="receiptId" value={rc.id} />
                      <input type="hidden" name="decision" value="reject" />
                      <div className="min-w-0 flex-1 basis-64">
                        <label htmlFor={`reason-${rc.id}`} className="block text-sm font-medium">
                          거절 이유
                        </label>
                        <select
                          id={`reason-${rc.id}`}
                          name="reason"
                          defaultValue={RECEIPT_REJECT_REASONS[0]}
                          className="mt-1 h-11 w-full rounded-lg border border-input bg-background px-3 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
                        >
                          {RECEIPT_REJECT_REASONS.map((reason) => (
                            <option key={reason} value={reason}>
                              {reason}
                            </option>
                          ))}
                        </select>
                      </div>
                      <Button type="submit" variant="outline" size="touch">
                        거절하기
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

      <section aria-labelledby="tiers" className="mt-10">
        <h2 id="tiers" className="text-lg font-bold">
          등급이 바뀐 기록
        </h2>
        <p className="mt-1 text-[15px] text-muted-foreground">
          최근 30개. 참여자는 평가를 저장할 때, 평가자는 매일 새벽 2시에 판정합니다 (docs/TIERS.md).
        </p>
        {tiersRes.data.length === 0 ? (
          <p className="mt-2 text-[15px] text-muted-foreground">아직 바뀐 사람이 없습니다.</p>
        ) : (
          <ul className="mt-2 divide-y rounded-xl border bg-card">
            {tiersRes.data.map((h) => (
              <li key={h.id} className="p-4 text-[15px]">
                <p>
                  <span className="font-medium">{h.users?.nickname ?? "지운 계정"}</span> · {TIER_NAMES[h.from_tier]} → {TIER_NAMES[h.to_tier]}
                </p>
                <p className="text-[13px] text-muted-foreground">
                  {TIER_REASON_LABELS[h.reason] ?? h.reason} · {formatDate(h.created_at)}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="exposure" className="mt-10">
        <h2 id="exposure" className="text-lg font-bold">
          밤·낮 추천 비중
        </h2>
        <p className="mt-1 mb-3 text-[15px] text-muted-foreground">
          홈의 &lsquo;점수 높은 가게&rsquo;·&lsquo;첫 평가를 기다리는 가게&rsquo;에 분류마다 몇 곳씩 넣을지, &lsquo;종류로 찾기&rsquo;를
          어떤 순서로 둘지 테마마다 정합니다. 옆 숫자는 점수 높은 가게 10곳 가운데 그 분류 몫이고, 가게가 모자란 분류의 자리는
          다른 분류가 채웁니다. &lsquo;빼기&rsquo;는 추천 목록에서만 빠지고 검색에는 남습니다. 하위 분류는 위 분류를 따릅니다.
        </p>
        <form
          key={tops.map((c) => `${c.day_exposure}${c.night_exposure}`).join("")}
          action={saveExposure}
          className="rounded-xl border bg-card"
        >
          <table className="w-full text-[15px]">
            <thead>
              <tr className="border-b text-left text-sm text-muted-foreground">
                <th scope="col" className="px-4 py-2 font-medium">
                  분류
                </th>
                <th scope="col" className="px-2 py-2 font-medium">
                  낮
                </th>
                <th scope="col" className="px-2 py-2 font-medium">
                  밤
                </th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {tops.map((c, i) => (
                <tr key={c.id}>
                  <th scope="row" className="px-4 py-2 text-left font-medium">
                    {c.name}
                  </th>
                  {(["day", "night"] as const).map((t) => (
                    <td key={t} className="px-2 py-2">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <select
                          name={`${t}-${c.id}`}
                          aria-label={`${c.name} ${t === "day" ? "낮" : "밤"}`}
                          defaultValue={exposureOf(c, t)}
                          className="h-11 w-24 rounded-lg border border-input bg-background px-3 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
                        >
                          {EXPOSURE_LABELS.map((label, v) => (
                            <option key={v} value={v}>
                              {label}
                            </option>
                          ))}
                        </select>
                        <span className="text-[13px] text-muted-foreground tabular-nums">약 {quota[t][i]}곳</span>
                      </div>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          <div className="border-t p-4">
            <Button type="submit" size="touch">
              비중 저장하기
            </Button>
          </div>
        </form>
      </section>

      <section aria-labelledby="recompute" className="mt-10">
        <h2 id="recompute" className="text-lg font-bold">
          점수 다시 계산
        </h2>
        <p className="mt-1 mb-3 text-[15px] text-muted-foreground">
          매주 목요일 새벽 2시에 저절로 합니다. 누르면 그 사이 들어온 평가도 바로 점수에 들어가니, 설정값(BAYES_C)을 바꿨을 때처럼 꼭 필요할 때만 누르세요.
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
