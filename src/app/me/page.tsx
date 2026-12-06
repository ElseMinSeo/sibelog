import type { Metadata } from "next"
import Link from "next/link"
import { DistributionBars } from "@/components/score"
import { Button } from "@/components/ui/button"
import { requireUserId } from "@/lib/auth"
import { formatDate, scoreLabel } from "@/lib/rating/format"
import { createClient } from "@/lib/supabase/server"
import { restaurantPath } from "@/lib/url"
import { signOut } from "../login/actions"

export const metadata: Metadata = { title: "내 평가", robots: { index: false } }

export default async function MePage() {
  const userId = await requireUserId("/me")
  const supabase = await createClient()
  const [{ data: me }, { data: reviews, error }] = await Promise.all([
    supabase.from("users").select("nickname").eq("id", userId).maybeSingle(),
    supabase
      .from("reviews")
      .select("id, taste_score, comment, is_hidden, updated_at, restaurants(name, slug, region)")
      .eq("user_id", userId)
      .order("updated_at", { ascending: false }),
  ])
  if (error) throw error

  // 내 점수 분포: 스스로 쏠림을 보게 한다 (SPEC §8)
  const dist = [0, 0, 0, 0, 0, 0]
  for (const r of reviews) dist[r.taste_score] += 1

  return (
    <div className="mx-auto max-w-2xl px-4 pt-6 pb-16">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">내 평가</h1>
          <p className="mt-0.5 text-[15px] text-muted-foreground">{me?.nickname}</p>
        </div>
        <form action={signOut}>
          <Button type="submit" variant="outline" size="touch">
            로그아웃
          </Button>
        </form>
      </div>

      <section aria-labelledby="my-dist" className="mt-6 rounded-xl bg-muted p-4">
        <h2 id="my-dist" className="text-[15px] font-semibold">
          내 점수 분포 <span className="font-normal text-muted-foreground">({reviews.length}개)</span>
        </h2>
        <p className="mt-0.5 text-sm text-muted-foreground">대부분의 가게는 0~2점입니다. 4~5점이 많다면 기준을 한번 돌아봐 주세요.</p>
        <div className="mt-3">
          <DistributionBars dist={dist} label="내 점수 분포" />
        </div>
      </section>

      <section aria-labelledby="my-list" className="mt-8">
        <h2 id="my-list" className="text-lg font-bold">
          남긴 평가
        </h2>
        {reviews.length === 0 ? (
          <p className="mt-3 rounded-xl border border-dashed px-4 py-8 text-center text-[15px] text-muted-foreground">
            아직 남긴 평가가 없습니다.{" "}
            <Link href="/" className="font-medium text-foreground underline underline-offset-4">
              가게 찾기
            </Link>
          </p>
        ) : (
          <ul className="mt-2 divide-y">
            {reviews.map((r) => (
              <li key={r.id} className="py-3">
                {r.restaurants ? (
                  <Link
                    href={restaurantPath(r.restaurants.slug)}
                    className="font-semibold underline-offset-4 hover:underline focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
                  >
                    {r.restaurants.name}
                  </Link>
                ) : (
                  <span className="font-semibold text-muted-foreground">내려간 가게</span>
                )}
                <p className="text-[15px]">
                  <span className="font-bold tabular-nums">{r.taste_score}점</span>{" "}
                  <span className="text-muted-foreground">{scoreLabel(r.taste_score)}</span>
                </p>
                {r.comment ? <p className="mt-0.5 text-[15px] break-words">{r.comment}</p> : null}
                <p className="text-[13px] text-muted-foreground">
                  {formatDate(r.updated_at)}
                  {r.is_hidden ? " · 운영자가 목록에서 내린 평가" : ""}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
