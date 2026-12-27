import type { Metadata } from "next"
import Link from "next/link"
import { DistributionBars } from "@/components/score"
import { Button } from "@/components/ui/button"
import { TIER_NAMES, TIERS_ENABLED } from "@/config/tiers"
import { requireUserId } from "@/lib/auth"
import type { Msg } from "@/lib/i18n/core"
import { getI18n } from "@/lib/i18n/server"
import { scoreLabel } from "@/lib/rating/format"
import { createAdminClient } from "@/lib/supabase/admin"
import { createClient } from "@/lib/supabase/server"
import { loadMyTier } from "@/lib/tier-server"
import { restaurantPath } from "@/lib/url"
import { signOut } from "../login/actions"
import { DeleteAccountDialog, DeleteReviewDialog, NicknameDialog } from "./account-dialogs"
import { Rewards, TierProgress } from "./tier-section"

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n()
  return { title: t("내 평가"), robots: { index: false } }
}

// 가장 최근 영수증의 상태 (올리기는 가게 화면에서)
const RECEIPT_STATUS: Record<string, Msg> = {
  verified: "영수증 인증",
  pending: "영수증 확인 중",
  rejected: "영수증 인증 안 됨",
}

export default async function MePage() {
  const userId = await requireUserId("/me")
  const [supabase, { t, tx, date, nick, name }] = await Promise.all([createClient(), getI18n()])
  const [{ data: me }, { data: reviews, error }, tier] = await Promise.all([
    supabase.from("users").select("nickname").eq("id", userId).maybeSingle(),
    supabase
      .from("reviews")
      .select("id, taste_score, comment, is_hidden, updated_at, restaurants(name, slug, region), receipts(status, created_at)")
      .eq("user_id", userId)
      .order("updated_at", { ascending: false })
      .order("created_at", { referencedTable: "receipts", ascending: false }),
    // 등급·보상 (TIERS.md). 끄면 아무것도 보이지 않는다
    // 등급 쪽이 실패해도 내 평가·계정 화면은 열린다
    TIERS_ENABLED
      ? loadMyTier(createAdminClient(), userId).catch((e) => {
          console.error("loadMyTier", e)
          return null
        })
      : null,
  ])
  if (error) throw error

  // 내 점수 분포: 스스로 쏠림을 보게 한다 (SPEC §8)
  const dist = [0, 0, 0, 0, 0, 0]
  for (const r of reviews) dist[r.taste_score] += 1

  return (
    <div className="mx-auto max-w-2xl px-4 pt-6 pb-16">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">{t("내 평가")}</h1>
          <p className="mt-0.5 flex flex-wrap items-center gap-x-3 text-[15px] text-muted-foreground">
            <span>
              <span>{nick(me?.nickname ?? "")}</span>
              {tier ? <span> · {t(TIER_NAMES[tier.tier])}</span> : null}
            </span>
            {me ? <NicknameDialog nickname={me.nickname} /> : null}
          </p>
        </div>
        <form action={signOut}>
          <Button type="submit" variant="outline" size="touch">
            {t("로그아웃")}
          </Button>
        </form>
      </div>

      {tier ? <TierProgress data={tier} /> : null}

      {reviews.length === 0 ? (
        // 처음 온 사람: 빈 분포 막대와 "4~5점이 많다면" 안내는 뜻이 없으니, 무엇이 여기에 모이는지와 갈 곳 하나만 보인다
        <section aria-labelledby="my-empty" className="mt-8 border-t pt-6">
          <h2 id="my-empty" className="text-xl font-bold tracking-tight">
            {t("아직 남긴 평가가 없습니다")}
          </h2>
          <p className="mt-1 text-[15px] text-muted-foreground">
            {t("가게 화면에서 평가를 남기면 여기에 모이고, 내 점수 분포도 함께 보입니다.")}
          </p>
          <Button asChild size="cta" className="mt-5 w-full sm:w-auto sm:px-8">
            <Link href="/search">{t("가게 찾기")}</Link>
          </Button>
        </section>
      ) : (
        <>
          <section aria-labelledby="my-dist" className="mt-6 rounded-xl border bg-card p-4">
            <h2 id="my-dist" className="text-[15px] font-semibold">
              {t("내 점수 분포")} <span className="font-normal text-muted-foreground">{t("({n}개)", { n: reviews.length })}</span>
            </h2>
            <p className="mt-0.5 text-sm text-muted-foreground">{t("대부분의 가게는 0~2점입니다. 4~5점이 많다면 기준을 한번 돌아봐 주세요.")}</p>
            <div className="mt-3">
              <DistributionBars dist={dist} label={t("내 점수 분포")} />
            </div>
          </section>

          {tier ? <Rewards data={tier} /> : null}

          <section aria-labelledby="my-list" className="mt-8 border-t pt-4">
            <h2 id="my-list" className="text-xl font-bold tracking-tight">
              {t("남긴 평가")}
            </h2>
            <ul className="mt-1 divide-y">
              {reviews.map((r) => (
                // 가게 화면의 평가 목록과 같은 꼴: 왼쪽 점수 칸, 오른쪽에 가게·뜻·코멘트·날짜
                <li key={r.id} className="flex gap-4 pt-4 pb-1">
                  <p className="w-11 shrink-0 text-xl leading-7 font-bold tabular-nums">
                    {r.taste_score}
                    <span className="text-[15px] font-semibold">{t("점")}</span>
                  </p>
                  <div className="min-w-0 flex-1">
                    {r.restaurants ? (
                      <Link
                        href={restaurantPath(r.restaurants.slug)}
                        className="-my-2 inline-flex min-h-11 items-center text-[15px] leading-7 font-semibold underline-offset-4 hover:underline focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
                      >
                        {name(r.restaurants.name)}
                      </Link>
                    ) : (
                      <p className="text-[15px] leading-7 font-semibold text-muted-foreground">{t("내려간 가게")}</p>
                    )}
                    <p className="text-sm text-muted-foreground">{tx(scoreLabel(r.taste_score))}</p>
                    {r.comment ? <p className="mt-1 text-[15px] break-words">{r.comment}</p> : null}
                    <div className="flex items-center justify-between gap-3">
                      <p className="py-3 text-[13px] text-muted-foreground">
                        {date(r.updated_at)}
                        {r.receipts[0] ? ` · ${t(RECEIPT_STATUS[r.receipts[0].status])}` : ""}
                        {r.is_hidden ? ` · ${t("운영자가 목록에서 내린 평가")}` : ""}
                      </p>
                      {r.is_hidden ? null : (
                        <DeleteReviewDialog reviewId={r.id} name={r.restaurants ? name(r.restaurants.name) : t("내려간 가게")} score={r.taste_score} />
                      )}
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        </>
      )}

      {/* 스토어 앱 심사는 앱 밖(웹)에서도 계정을 지울 수 있는 주소를 요구한다: /me#account */}
      <section id="account" aria-labelledby="my-account" className="mt-10 scroll-mt-20 border-t pt-6">
        <h2 id="my-account" className="text-xl font-bold tracking-tight">
          {t("계정")}
        </h2>
        <p className="mt-1 text-[15px] text-muted-foreground">{t("계정을 지우면 남긴 평가도 함께 지워집니다.")}</p>
        <div className="mt-4">
          <DeleteAccountDialog reviewCount={reviews.length} />
        </div>
      </section>
    </div>
  )
}
