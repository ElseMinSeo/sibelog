"use client"

import { useEffect } from "react"

/** 가게 화면을 연 것을 한 번 알린다. 같은 탭에서 다시 열거나 새로 고침하면 세지 않는다. */
export function ViewBeacon({ restaurantId }: { restaurantId: number }) {
  useEffect(() => {
    const key = `viewed:${restaurantId}`
    try {
      if (sessionStorage.getItem(key)) return
      sessionStorage.setItem(key, "1")
    } catch {
      // 저장소를 못 쓰는 브라우저(사생활 보호 모드 일부)는 열 때마다 센다
    }
    fetch("/api/view", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ restaurantId }),
      keepalive: true,
    }).catch(() => {})
  }, [restaurantId])
  return null
}
