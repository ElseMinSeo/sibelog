"use client"

import { setNonce } from "get-nonce"

// Radix 대화 상자는 열릴 때 뒤 화면 스크롤을 막는 <style>을 넣는다 (react-remove-scroll → get-nonce).
// 페이지 CSP는 nonce 없는 <style>을 막으므로 (src/lib/csp.ts), 문서를 받을 때의 nonce를 여기서 넘겨 준다.
// props로 받지 않는다: 서버 액션 뒤 레이아웃이 다시 그려지면 새 요청의 nonce가 와서 문서의 CSP와 어긋난다.
// Next.js가 자기 <script>에 붙인 nonce를 읽는다 (속성 값은 브라우저가 숨기지만 nonce 속성(property)은 남는다).
if (typeof document !== "undefined") {
  const nonce = document.querySelector<HTMLScriptElement>("script[nonce]")?.nonce
  if (nonce) setNonce(nonce)
}

/** 레이아웃에 한 번 두어 위 코드가 화면 스크립트에 실리게 한다. */
export function StyleNonce() {
  return null
}
