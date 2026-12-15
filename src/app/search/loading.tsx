import { ListSkeleton, LoadingPage, Skeleton } from "@/components/skeleton"

export default function Loading() {
  // 화면 높이 - 머리글(h-14): 결과가 들어올 때 바닥글이 움직이며 화면이 튀지 않게, 바닥글을 처음부터 화면 아래에 둔다 (page.tsx도 같다)
  return (
    <LoadingPage className="mx-auto min-h-[calc(100svh-3.5rem)] max-w-3xl px-4 pt-6 pb-16 md:px-6 md:pt-10">
      <Skeleton className="h-12 rounded-lg" />
      <Skeleton className="mt-8 mb-3 h-4 w-48" />
      <ListSkeleton rows={8} />
    </LoadingPage>
  )
}
