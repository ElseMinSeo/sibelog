"use client"

import { createContext, useContext, useMemo } from "react"
import type { Locale } from "@/config/locale"
import { createI18n, type Dict, type I18n } from "./core"

const Context = createContext<I18n | null>(null)

/** 레이아웃이 지금 언어의 번역만 넘긴다 (모든 언어를 브라우저로 보내지 않게). */
export function I18nProvider({ locale, dict, children }: { locale: Locale; dict: Dict; children: React.ReactNode }) {
  const value = useMemo(() => createI18n(locale, dict), [locale, dict])
  return <Context value={value}>{children}</Context>
}

export function useI18n(): I18n {
  const value = useContext(Context)
  if (!value) throw new Error("I18nProvider가 없습니다")
  return value
}
