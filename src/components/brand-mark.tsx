/**
 * 시베로그 마크: '시' 한 글자를 선으로 그린 것 (app/icon.svg 와 같은 선, 바탕 상자만 뺐다).
 * 글자색을 따르므로 밤·낮 테마 모두에 맞는다. 글자 옆 장식이라 화면 읽기 프로그램에는 숨긴다.
 */
export function BrandMark({ className }: { className?: string }) {
  return (
    <svg viewBox="96 96 320 320" aria-hidden className={className}>
      <defs>
        <clipPath id="brand-mark-band">
          <rect x="0" y="132" width="512" height="248" />
        </clipPath>
      </defs>
      <g clipPath="url(#brand-mark-band)" stroke="currentColor" strokeWidth="46" fill="none">
        <line x1="224" y1="96" x2="108" y2="424" />
        <line x1="182" y1="214" x2="322" y2="430" />
      </g>
      <rect x="356" y="112" width="46" height="288" fill="currentColor" />
    </svg>
  )
}
