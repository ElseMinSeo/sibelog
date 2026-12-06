import { redirect } from "next/navigation"
import { requireUserId } from "@/lib/auth"
import { restaurantPath } from "@/lib/url"
import { loadRestaurant } from "../restaurant"
import { RestaurantView, restaurantMetadata } from "../restaurant-view"

// 평가 화면: 가게 상세 위에 평가 시트를 연 상태. 로그인 뒤 여기로 돌아온다 (SPEC §7).
export async function generateMetadata({ params }: PageProps<"/r/[slug]/review">) {
  const { slug } = await params
  return restaurantMetadata(await loadRestaurant(slug, "review"), { index: false })
}

export default async function ReviewPage({ params }: PageProps<"/r/[slug]/review">) {
  const { slug } = await params
  const restaurant = await loadRestaurant(slug, "review")
  // 폐업한 가게는 평가를 받지 않는다. 옛 평가 링크로 와도 가게 화면으로
  if (restaurant.business_status === "closed") redirect(restaurantPath(restaurant.slug))
  await requireUserId(restaurantPath(restaurant.slug, "review"))
  return <RestaurantView restaurant={restaurant} openReview />
}
