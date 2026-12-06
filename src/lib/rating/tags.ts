// 태그 묶기. 점수는 맛만 반영하므로(SPEC §2-1) 맛 태그와 "맛 말고" 태그를 나눠 보여 준다.

export const TASTE_AXES = ["seasoning", "ingredient", "cooking", "flavor", "texture"] as const
export const OTHER_AXES = ["portion", "service", "wait", "atmosphere"] as const

export type Tag = {
  id: number
  label: string
  axis: string
  polarity: string
  is_reason: boolean
  category_id: number | null
  sort_order: number
}

export type TagCount = { tag_id: number; label: string; axis: string; polarity: string; count: number }

const isTaste = (axis: string) => (TASTE_AXES as readonly string[]).includes(axis)

/** 이 가게에서 고를 수 있는 태그: 공통 + 이 분류 전용 + 상위 분류 전용. DB의 save_review 검사와 같은 규칙. */
export function tagsForRestaurant(tags: Tag[], cat: { categoryId: number; parentId: number | null }) {
  const usable = tags
    .filter((t) => t.category_id === null || t.category_id === cat.categoryId || t.category_id === cat.parentId)
    .sort((a, b) => a.sort_order - b.sort_order || a.id - b.id)
  return {
    taste: usable.filter((t) => isTaste(t.axis)),
    other: usable.filter((t) => !isTaste(t.axis)),
    reasons: {
      negative: usable.filter((t) => t.is_reason && t.polarity === "negative"),
      positive: usable.filter((t) => t.is_reason && t.polarity === "positive"),
    },
  }
}

/** 가게 상세: 자주 나온 맛 태그 상위 5개, 서비스·웨이팅 등은 따로 (집계 함수가 많은 순으로 준다). */
export function splitTagCounts(counts: TagCount[]) {
  return {
    taste: counts.filter((c) => isTaste(c.axis)).slice(0, 5),
    other: counts.filter((c) => !isTaste(c.axis)),
  }
}
