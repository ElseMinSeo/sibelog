"use client"

import { useEffect } from "react"

/** 연결이 끊겼을 때 보여 줄 화면(public/offline.html)을 위해 서비스 워커를 건다. 개발 서버에서는 걸지 않는다. */
export function ServiceWorker() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return
    navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" }).catch(() => {})
  }, [])
  return null
}
