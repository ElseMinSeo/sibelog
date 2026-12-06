import { loadRestaurant } from "./restaurant"
import { RestaurantView, restaurantMetadata } from "./restaurant-view"

export async function generateMetadata({ params }: PageProps<"/r/[slug]">) {
  const { slug } = await params
  return restaurantMetadata(await loadRestaurant(slug), { index: true })
}

export default async function RestaurantPage({ params }: PageProps<"/r/[slug]">) {
  const { slug } = await params
  return <RestaurantView restaurant={await loadRestaurant(slug)} openReview={false} />
}
