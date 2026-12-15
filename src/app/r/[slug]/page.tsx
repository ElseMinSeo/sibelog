import { REVIEW_MAX_PAGES } from "@/lib/data"
import { pagesParam } from "@/lib/paging"
import { loadRestaurant } from "./restaurant"
import { RestaurantView, restaurantMetadata } from "./restaurant-view"

export async function generateMetadata({ params }: PageProps<"/r/[slug]">) {
  const { slug } = await params
  return restaurantMetadata(await loadRestaurant(slug), { index: true })
}

export default async function RestaurantPage({ params, searchParams }: PageProps<"/r/[slug]">) {
  const { slug } = await params
  const { reviews } = await searchParams
  return <RestaurantView restaurant={await loadRestaurant(slug)} openReview={false} reviewPages={pagesParam(reviews, REVIEW_MAX_PAGES)} />
}
