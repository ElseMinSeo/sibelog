import "server-only"
import { notFound, permanentRedirect } from "next/navigation"
import { getRestaurant, getSlugById } from "@/lib/data"
import { parseSlugId, restaurantPath, safeDecode } from "@/lib/url"

/**
 * 주소의 슬러그로 가게를 찾는다. 숫자 id만 믿고, 이름 부분이 다르면(이름이 바뀜) 지금 주소로,
 * 합쳐진 가게면 남은 가게로 영구 이동시킨다. 공유된 옛 링크가 깨지지 않게.
 */
export async function loadRestaurant(slugParam: string, sub?: "review") {
  const id = parseSlugId(safeDecode(slugParam))
  if (!id) notFound()
  const restaurant = await getRestaurant(id)
  if (!restaurant) notFound()

  if (restaurant.merged_into) {
    const target = await getSlugById(restaurant.merged_into)
    if (!target) notFound()
    permanentRedirect(restaurantPath(target, sub))
  }
  if (safeDecode(slugParam).normalize("NFC") !== restaurant.slug.normalize("NFC")) {
    permanentRedirect(restaurantPath(restaurant.slug, sub))
  }
  return restaurant
}
