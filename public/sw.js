// 시베로그 서비스 워커: 연결이 끊긴 채 화면을 열면 브라우저 오류 대신 offline.html을 보여 준다.
// 페이지나 데이터는 저장하지 않는다 (점수는 늘 새로 받아야 한다). 바꾸면 CACHE 이름의 숫자를 올린다.
const CACHE = "sibelog-offline-2"
const OFFLINE = "/offline.html"

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.add(new Request(OFFLINE, { cache: "reload" }))))
  self.skipWaiting()
})

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys()
      await Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key)))
      if (self.registration.navigationPreload) await self.registration.navigationPreload.enable()
      await self.clients.claim()
    })(),
  )
})

self.addEventListener("fetch", (event) => {
  if (event.request.mode !== "navigate") return
  event.respondWith(
    (async () => {
      try {
        return (await event.preloadResponse) || (await fetch(event.request))
      } catch {
        return (await caches.match(OFFLINE)) || Response.error()
      }
    })(),
  )
})
