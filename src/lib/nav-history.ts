// 이 탭에서 앱 안 이동이 있었는지. 있었으면 '뒤로'는 브라우저 뒤로, 없으면(링크로 바로 들어옴) 홈으로.
// 새로고침하면 처음부터 센다 (그때는 홈으로 가도 길을 잃지 않는다).
let seen = 0
let lastPath: string | null = null

export function noteNavigation(pathname: string) {
  if (pathname !== lastPath) {
    seen += 1
    lastPath = pathname
  }
}

export function cameFromInsideApp() {
  return seen > 1
}
