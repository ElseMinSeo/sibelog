import { SearchIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"

/** 검색은 일반 GET 폼 (자바스크립트 없이도 동작, 주소로 공유 가능). */
export function SearchForm({ defaultValue = "", autoFocus = false }: { defaultValue?: string; autoFocus?: boolean }) {
  return (
    <form action="/search" role="search" className="flex gap-2">
      <label htmlFor="q" className="sr-only">
        가게 이름이나 동네
      </label>
      <Input
        id="q"
        name="q"
        type="search"
        defaultValue={defaultValue}
        autoFocus={autoFocus}
        placeholder="가게 이름, 동네, 음식 (예: 연희동 만두)"
        maxLength={60}
        enterKeyHint="search"
        className="h-12 flex-1 text-base"
      />
      <Button type="submit" size="cta">
        <SearchIcon aria-hidden />
        검색
      </Button>
    </form>
  )
}
