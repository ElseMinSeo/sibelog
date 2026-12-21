import Link from "next/link"
import { Check } from "lucide-react"
import { REWARD_CONFIG, REWARD_NAMES, TIER_NAMES, tierConfig, TIERS_ENABLED } from "@/config/tiers"
import type { loadMyTier } from "@/lib/tier-server"
import { gauge, remainingText, saltinessShort, saltinessText, t3Checklist } from "@/lib/tiers"
import { restaurantPath } from "@/lib/url"
import { cn } from "@/lib/utils"
import { ShareCardButton } from "./share-card-button"

export type MyTier = NonNullable<Awaited<ReturnType<typeof loadMyTier>>>

const card = "mt-6 rounded-xl border bg-card p-4"
const h2 = "text-[15px] font-semibold"
const sub = "mt-0.5 text-sm text-muted-foreground"

/** 입문: 참여자까지 진행 게이지 (TIERS.md §5-2). 참여자·평가자: 평가자 조건 체크리스트 (§5-5). */
export function TierProgress({ data }: { data: MyTier }) {
  if (data.tier <= 1) return <T2Gauge data={data} />
  if (data.tier <= 3) return <T3Checklist data={data} />
  return null
}

function T2Gauge({ data }: { data: MyTier }) {
  const g = gauge(data.stats, data.unlocked)
  const pct = Math.round(g.progress * 100)
  return (
    <section aria-labelledby="my-tier" className={card}>
      <h2 id="my-tier" className={h2}>
        {TIER_NAMES[2]}까지
      </h2>
      <p className={sub}>
        서로 다른 {tierConfig.T2_MIN_WEEKS}주에 걸쳐 평가 {tierConfig.T2_MIN_REVIEWS}건을 남기면 {TIER_NAMES[2]}가 돼요. 한 주에 여러 건을 남기면
        한 주로 세요.
      </p>
      <div
        role="progressbar"
        aria-label={`${TIER_NAMES[2]}까지 진행`}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={pct}
        className="relative mt-4 h-2.5 bg-track"
      >
        <div className="h-full bg-foreground" style={{ width: `${pct}%` }} />
        {/* 중간 보상 지점. 열린 것은 채운 칸, 아직인 것은 빈 칸 */}
        {g.marks.map((m) => (
          <span
            key={m.reward}
            aria-hidden
            className={cn(
              "absolute top-1/2 size-3.5 -translate-x-1/2 -translate-y-1/2 border-2",
              m.open ? "border-foreground bg-foreground" : "border-muted-foreground bg-card",
            )}
            style={{ left: `${m.at * 100}%` }}
          />
        ))}
      </div>
      <p className="mt-3 text-[15px] tabular-nums">
        {g.reviews.need}건 중 {Math.min(g.reviews.have, g.reviews.need)}건 · {g.weeks.need}주 중 {Math.min(g.weeks.have, g.weeks.need)}주
      </p>
      {g.next ? (
        <p className="mt-1 text-sm text-muted-foreground">
          다음 보상 <span className="font-semibold text-foreground">{REWARD_NAMES[g.next.reward]}</span>: {remainingText(g.next)}
        </p>
      ) : null}
    </section>
  )
}

function T3Checklist({ data }: { data: MyTier }) {
  const items = t3Checklist(data.stats)
  const keeping = data.tier === 3
  return (
    <section aria-labelledby="my-tier" className={card}>
      <h2 id="my-tier" className={h2}>
        {keeping ? `${TIER_NAMES[3]} 조건` : `${TIER_NAMES[3]}까지`}
      </h2>
      <p className={sub}>
        {keeping
          ? `매일 새벽에 다시 봐요. 아래를 못 지키면 ${TIER_NAMES[2]}로 돌아가고, 다시 채우면 다음 날 돌아와요.`
          : `아래를 모두 채우면 다음 날 새벽에 ${TIER_NAMES[3]}가 돼요.`}
      </p>
      <ul className="mt-2 divide-y">
        {items.map((c) => (
          <li key={c.label} className="flex min-h-11 items-center gap-2.5 py-1.5 text-[15px]">
            {c.met ? <Check aria-hidden strokeWidth={2.4} className="size-4 shrink-0" /> : <span aria-hidden className="size-4 shrink-0" />}
            <span className="flex-1">{c.label}</span>
            <span className={cn("text-sm tabular-nums", c.met ? "text-foreground" : "text-muted-foreground")}>
              {c.value ? (
                <>
                  {c.value}
                  <span className="sr-only">{c.met ? " 충족" : " 미충족"}</span>
                </>
              ) : c.met ? (
                "충족"
              ) : (
                "미충족"
              )}
            </span>
          </li>
        ))}
      </ul>
      <p className="mt-2 text-sm text-muted-foreground">
        짝 비교: 평가를 저장한 뒤 가끔, 같은 종류의 두 가게 중 어디가 더 맛있었는지 물어요. 내 점수와 맞게 답하는지를 봐요.
      </p>
    </section>
  )
}

/** 열린 보상 (TIERS.md §5-3). 잠긴 보상은 게이지의 "다음 보상"으로만 알린다. */
export function Rewards({ data }: { data: MyTier }) {
  return (
    <>
      {data.report ? <TasteReport report={data.report} full={data.full} /> : null}
      {data.impact ? <Impact impact={data.impact} /> : null}
      {data.match ? <Match match={data.match} /> : null}
    </>
  )
}

function TasteReport({ report, full }: { report: NonNullable<MyTier["report"]>; full: boolean }) {
  return (
    <section aria-labelledby="my-report" className={card}>
      <div className="flex items-start justify-between gap-3">
        <h2 id="my-report" className={cn(h2, "pt-2.5")}>
          {full ? REWARD_NAMES.full_report : REWARD_NAMES.mini_report}
        </h2>
        <ShareCardButton />
      </div>
      <p className="mt-2 text-lg leading-snug font-bold">{saltinessText(report.saltiness)}</p>
      <p className={sub}>가게마다 내 점수에서 그 가게의 다른 사람 평균을 뺀 값의 평균이에요.</p>
      {report.topTags.length ? (
        <div className="mt-4">
          <h3 className="text-sm font-medium">자주 쓴 태그</h3>
          <ul className="mt-1.5 flex flex-wrap gap-1.5">
            {report.topTags.map((t) => (
              <li key={t} className="border px-2.5 py-1 text-sm">
                {t}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      {full ? (
        report.byCategory.length ? (
          <div className="mt-4">
            <h3 className="text-sm font-medium">분류별</h3>
            <ul className="mt-1 divide-y">
              {report.byCategory.map((c) => (
                <li key={c.name} className="flex items-center justify-between gap-3 py-2 text-[15px]">
                  <span>
                    {c.name} <span className="text-sm text-muted-foreground tabular-nums">({c.places}곳)</span>
                  </span>
                  <span className="tabular-nums">{saltinessShort(c.saltiness)}</span>
                </li>
              ))}
            </ul>
          </div>
        ) : null
      ) : (
        <p className="mt-4 text-sm text-muted-foreground">{TIER_NAMES[2]}가 되면 분류별 짠 정도도 볼 수 있어요.</p>
      )}
    </section>
  )
}

function Impact({ impact }: { impact: NonNullable<MyTier["impact"]> }) {
  return (
    <section aria-labelledby="my-impact" className={card}>
      <h2 id="my-impact" className={h2}>
        {REWARD_NAMES.impact_alerts}
      </h2>
      <p className="mt-2 text-[15px]">
        {impact.total
          ? `최근 ${REWARD_CONFIG.IMPACT_DAYS}일 동안 내가 평가한 가게 화면이 ${impact.total}번 열렸어요.`
          : `최근 ${REWARD_CONFIG.IMPACT_DAYS}일 동안 내가 평가한 가게 화면이 아직 열리지 않았어요.`}
      </p>
      <p className={sub}>내 평가가 올라간 다음 날부터, 그 가게를 평가하지 않은 사람이 연 횟수예요.</p>
      {impact.places.length ? (
        <ul className="mt-2 divide-y">
          {impact.places.map((p) => (
            <li key={p.restaurant_id} className="flex items-center justify-between gap-3">
              <PlaceLink slug={p.slug} name={p.name} />
              <span className="shrink-0 text-sm text-muted-foreground tabular-nums">{p.views}번</span>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  )
}

function Match({ match }: { match: NonNullable<MyTier["match"]> }) {
  return (
    <section aria-labelledby="my-match" className={card}>
      <h2 id="my-match" className={h2}>
        {REWARD_NAMES.taste_match}
      </h2>
      {match.peers.length === 0 ? (
        <p className="mt-2 text-[15px] text-muted-foreground">아직 견줄 만큼 평가가 쌓인 사람이 없어요. 평가가 늘면 다시 찾아 드려요.</p>
      ) : (
        <>
          <p className="mt-2 text-[15px]">
            {match.peers
              .map((p) => p.nickname + (TIERS_ENABLED && p.tier >= 2 ? ` (${TIER_NAMES[p.tier]})` : ""))
              .join(", ")}
          </p>
          <p className={sub}>자주 쓰는 태그와 짠 정도가 나와 비슷한 사람이에요.</p>
          <h3 className="mt-4 text-sm font-medium">이 사람들이 {REWARD_CONFIG.MATCH_PLACE_MIN_SCORE}점 이상 준, 내가 안 가 본 가게</h3>
          {match.places.length ? (
            <ul className="mt-1 divide-y">
              {match.places.map((p) => (
                <li key={p.restaurant_id} className="flex items-center justify-between gap-3">
                  <PlaceLink slug={p.slug} name={p.name} />
                  <span className="shrink-0 text-sm text-muted-foreground">{p.region}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-1 text-sm text-muted-foreground">아직 없어요.</p>
          )}
        </>
      )}
    </section>
  )
}

function PlaceLink({ slug, name }: { slug: string; name: string }) {
  return (
    <Link
      href={restaurantPath(slug)}
      className="inline-flex min-h-11 min-w-0 items-center text-[15px] font-semibold break-words underline-offset-4 hover:underline focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
    >
      {name}
    </Link>
  )
}
