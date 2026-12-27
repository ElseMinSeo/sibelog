import { createElement, Fragment, type ReactNode } from "react"
import { type Locale, LOCALE_TAG } from "@/config/locale"
import type { MESSAGES } from "./messages"

/** 번역할 문장. 한국어 원문이 곧 열쇠라, messages.ts에 없는 문장을 쓰면 타입 검사에서 걸린다. */
export type Msg = keyof typeof MESSAGES
export type Vars = Record<string, string | number>
/** 한 언어의 번역만 담은 표 (한국어는 빈 표) */
export type Dict = Record<string, string>

// {n} = 값, {n|review|reviews} = n이 하나일 때·여럿일 때의 낱말
const SLOT = /\{(\w+)(?:\|([^|}]*)\|([^}]*))?\}/g

export function createI18n(locale: Locale, dict: Dict) {
  const tag = LOCALE_TAG[locale]
  const plural = new Intl.PluralRules(tag)
  const number = new Intl.NumberFormat(tag)
  const num = (n: number) => number.format(n)

  /** 표에 있으면 번역, 없으면 그대로. DB의 분류·태그 이름과 설정의 문구처럼 타입으로 묶지 못하는 글에. */
  const tx = (text: string) => (Object.hasOwn(dict, text) ? dict[text] : text.replace(/##.*$/, ""))

  const slot = (vars: Vars, name: string, one?: string, other?: string) => {
    const v = vars[name]
    if (one !== undefined) return plural.select(Number(v)) === "one" ? one : other!
    return typeof v === "number" ? num(v) : String(v)
  }

  const t = (key: Msg, vars: Vars = {}) => tx(key).replace(SLOT, (_, name, one, other) => slot(vars, name, one, other))

  /** 문장 가운데 값만 꾸밀 때: wrap에 적은 값은 그 함수가 그린다. 언어마다 어순이 달라 문장을 쪼개지 않는다. */
  const rich = (key: Msg, vars: Vars, wrap: Record<string, (shown: string) => ReactNode>): ReactNode => {
    const text = tx(key)
    const out: ReactNode[] = []
    let at = 0
    for (const m of text.matchAll(SLOT)) {
      const shown = slot(vars, m[1], m[2], m[3])
      out.push(text.slice(at, m.index), m[2] === undefined && wrap[m[1]] ? wrap[m[1]](shown) : shown)
      at = m.index + m[0].length
    }
    out.push(text.slice(at))
    return createElement(Fragment, null, ...out)
  }

  const day = new Intl.DateTimeFormat(tag, { year: "numeric", month: "long", day: "numeric", timeZone: "Asia/Seoul" })
  const date = (iso: string) => day.format(new Date(iso))

  /** 자동 닉네임(평가자-xxxxxx)의 앞말만 바꾼다. 직접 고른 이름은 그대로. */
  const nick = (nickname: string) => nickname.replace(/^평가자(?=-|$)/, () => tx("평가자"))

  /** 소수로 적은 점수("3.42"). 프랑스어만 소수점이 쉼표다. */
  const dec = (fixed: string) => (locale === "fr" ? fixed.replace(".", ",") : fixed)

  return { locale, t, tx, rich, num, date, nick, dec }
}

export type I18n = ReturnType<typeof createI18n>
export type T = I18n["t"]
