import { unstable_isUnrecognizedActionError, unstable_rethrow } from "next/navigation"
import { startTransition, type FormEvent } from "react"
import type { Msg, T } from "@/lib/i18n/core"

const STALE: Msg = "사이트가 새로 바뀌었어요. 화면을 새로 고친 뒤 다시 해 주세요."

/**
 * 폼에서 서버 액션을 부른다. 연결이 끊기거나 서버가 넘어지면 에러 화면으로 넘어가 입력을 잃는 대신,
 * 폼 아래에 오류 문구를 띄워 고치거나 다시 보내게 한다. 이동(redirect)·404는 Next에 돌려준다.
 * - lost: 응답을 못 받음(fetch의 TypeError). 서버에서 이미 처리됐을 수 있으니 "확인하지 못했다"고 쓴다.
 * - failed: 서버가 오류를 돌려줌.
 * - 배포가 바뀌어 액션을 못 찾으면 새로 고쳐야만 풀리니 그렇게 알린다.
 */
export async function orFailed<R>(
  t: T,
  run: () => Promise<R>,
  messages: { lost: Msg; failed: Msg },
): Promise<R | { ok: false; error: string }> {
  try {
    return await run()
  } catch (e) {
    unstable_rethrow(e)
    if (unstable_isUnrecognizedActionError(e)) return { ok: false, error: t(STALE) }
    return { ok: false, error: t(e instanceof TypeError ? messages.lost : messages.failed) }
  }
}

/**
 * <form action> 대신 onSubmit으로 보낸다. React는 action이 끝나면 폼을 비우는데(고른 점수·적은 글까지),
 * 저장이 실패했을 때는 입력이 남아 있어야 고치거나 그대로 다시 보낼 수 있다.
 */
export function submitKeepingInput(dispatch: (fd: FormData) => void) {
  return (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const fd = new FormData(e.currentTarget, (e.nativeEvent as SubmitEvent).submitter)
    startTransition(() => dispatch(fd))
  }
}
