import { ListSkeleton, LoadingPage, Skeleton } from "@/components/skeleton"

export default function Loading() {
  return (
    <LoadingPage className="mx-auto max-w-3xl px-4 pt-6 pb-16 md:px-6 md:pt-10">
      <Skeleton className="h-12 rounded-lg" />
      <Skeleton className="mt-8 mb-3 h-4 w-48" />
      <ListSkeleton rows={8} />
    </LoadingPage>
  )
}
