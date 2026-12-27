import { SearchIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { getI18n } from "@/lib/i18n/server"

/** 검색은 일반 GET 폼 (자바스크립트 없이도 동작, 주소로 공유 가능). */
export async function SearchForm({ defaultValue = "", autoFocus = false }: { defaultValue?: string; autoFocus?: boolean }) {
  const { t } = await getI18n()
  return (
    <form action="/search" role="search" className="flex gap-2">
      <label htmlFor="q" className="sr-only">
        {t("가게 이름이나 동네")}
      </label>
      <Input
        id="q"
        name="q"
        type="search"
        defaultValue={defaultValue}
        autoFocus={autoFocus}
        placeholder={t("가게·동네·음식 (예: 연희동 만두)")}
        maxLength={60}
        enterKeyHint="search"
        className="h-12 flex-1 text-base md:text-base"
      />
      {/* 좁은 폰에서는 돋보기만 보여 입력칸을 넓힌다 ("검색"은 화면 읽기 프로그램에 그대로 읽힌다) */}
      <Button type="submit" size="cta" className="max-[400px]:w-12 max-[400px]:px-0 max-[400px]:[&_svg]:size-5">
        <SearchIcon aria-hidden />
        <span className="max-[400px]:sr-only">{t("검색")}</span>
      </Button>
    </form>
  )
}
