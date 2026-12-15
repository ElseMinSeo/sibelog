import { unstable_rethrow } from "next/navigation"
import { startTransition, type FormEvent } from "react"

/**
 * 폼에서 서버 액션을 부른다. 연결이 끊기거나 서버가 넘어지면 에러 화면으로 넘어가 입력을 잃는 대신,
 * 폼 아래에 오류 문구를 띄워 그대로 다시 보내게 한다. 이동(redirect)·404는 Next에 돌려준다.
 */
export async function orFailed<T>(run: () => Promise<T>, error: string): Promise<T | { ok: false; error: string }> {
  try {
    return await run()
  } catch (e) {
    unstable_rethrow(e)
    return { ok: false, error }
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
