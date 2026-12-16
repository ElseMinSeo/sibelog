/**
 * 프랜차이즈 지점의 가게 이름을 만든다: "교촌치킨" + "망원점" → "교촌치킨 망원점".
 * 공공데이터 가게 이름도 이렇게 지점이 이름 뒤에 붙어 있어서, 검색과 중복 검사가 같은 모양으로 맞는다.
 * 브랜드 칸에 지점까지 적었으면("교촌치킨 망원점") 지점을 한 번만 붙인다.
 */
export function franchiseName(brandInput: string, branchInput: string) {
  const branch = branchInput.trim()
  const full = brandInput.trim()
  const brand = full.endsWith(branch) && full.length > branch.length ? full.slice(0, -branch.length).trim() : full
  return { brand, name: `${brand} ${branch}` }
}
