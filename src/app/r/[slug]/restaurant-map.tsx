"use client"

import Script from "next/script"
import { useRef, useState } from "react"
import { useI18n } from "@/lib/i18n/client"

// 카카오맵 JavaScript API 중 여기서 쓰는 것만
type LatLng = object
type KakaoMaps = {
  load: (cb: () => void) => void
  LatLng: new (lat: number, lng: number) => LatLng
  Map: new (el: HTMLElement, opts: { center: LatLng; level: number }) => object
  Marker: new (opts: { position: LatLng; map: object }) => object
}
declare global {
  interface Window {
    kakao?: { maps: KakaoMaps }
  }
}

/** 가게 위치 지도 (SPEC §7-1). 키나 좌표가 없으면 부르는 쪽에서 그리지 않는다.
 * 불러오지 못하면 같은 크기 상자에 한 줄만 남긴다. 상자를 없애면 아래 내용이 한꺼번에 올라와 화면이 튄다. */
export function RestaurantMap({ appKey, lat, lng, name }: { appKey: string; lat: number; lng: number; name: string }) {
  const box = useRef<HTMLDivElement>(null)
  const [failed, setFailed] = useState(false)
  const { t } = useI18n()

  function draw() {
    const maps = window.kakao?.maps
    if (!maps) return setFailed(true)
    // 키가 틀리거나 도메인이 등록되지 않으면 load가 아예 돌아오지 않는다. 10초 안에 못 그리면 실패로 본다
    const timer = window.setTimeout(() => setFailed(true), 10_000)
    maps.load(() => {
      window.clearTimeout(timer)
      const el = box.current
      if (!el) return
      el.replaceChildren() // 다시 그릴 때 겹치지 않게
      const position = new maps.LatLng(lat, lng)
      const map = new maps.Map(el, { center: position, level: 3 })
      new maps.Marker({ position, map })
    })
  }

  if (failed) {
    return <p className="flex h-44 w-full items-center justify-center rounded-xl bg-muted text-sm text-muted-foreground">{t("지도를 불러오지 못했습니다")}</p>
  }
  return (
    <>
      <Script
        src={`https://dapi.kakao.com/v2/maps/sdk.js?appkey=${encodeURIComponent(appKey)}&autoload=false`}
        strategy="afterInteractive"
        onReady={draw}
        onError={() => setFailed(true)}
      />
      <div ref={box} role="img" aria-label={t("{name} 위치 지도", { name })} className="h-44 w-full overflow-hidden rounded-xl bg-muted" />
    </>
  )
}
