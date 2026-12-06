import { DUPLICATE_NAME_SIMILARITY } from "@/config/rating"

// 가게 등록 중복 검사 (SPEC §8). 띄어쓰기·괄호를 무시하고 이름이 비슷하면 경고한다.
// "가까운 위치"는 좌표가 없어서 같은 시·군·구로 대신한다 (호출하는 쪽이 같은 시·군·구만 넘긴다).

/** 괄호와 그 안의 글, 띄어쓰기, 기호를 빼고 소문자로. */
export function normalizeName(name: string): string {
  return name
    .replace(/\([^)]*\)|\[[^\]]*\]|\{[^}]*\}|<[^>]*>/g, "")
    .toLowerCase()
    .replace(/[^0-9a-z가-힣]/g, "")
}

function bigrams(s: string): string[] {
  const out: string[] = []
  for (let i = 0; i < s.length - 1; i += 1) out.push(s.slice(i, i + 2))
  return out
}

/** 0~1. 한쪽이 다른 쪽을 통째로 품으면(두 글자 이상) 1, 아니면 두 글자 묶음 겹침(Dice). */
export function nameSimilarity(a: string, b: string): number {
  const x = normalizeName(a)
  const y = normalizeName(b)
  if (!x || !y) return 0
  if (x === y) return 1
  const [short, long] = x.length <= y.length ? [x, y] : [y, x]
  if (short.length >= 2 && long.includes(short)) return 1

  const bx = bigrams(x)
  const by = bigrams(y)
  if (bx.length === 0 || by.length === 0) return 0
  const pool = [...by]
  let common = 0
  for (const g of bx) {
    const at = pool.indexOf(g)
    if (at >= 0) {
      common += 1
      pool.splice(at, 1)
    }
  }
  return (2 * common) / (bx.length + by.length)
}

export function findDuplicates<T extends { name: string }>(name: string, candidates: T[]): T[] {
  return candidates
    .map((c) => ({ c, s: nameSimilarity(name, c.name) }))
    .filter((x) => x.s >= DUPLICATE_NAME_SIMILARITY)
    .sort((p, q) => q.s - p.s)
    .map((x) => x.c)
}
