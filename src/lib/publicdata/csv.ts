import { createReadStream } from "node:fs"
import { open } from "node:fs/promises"
import { Readable, pipeline } from "node:stream"
import { parse } from "csv-parse"

/** 파일 앞부분이 UTF-8로 읽히면 UTF-8, 아니면 CP949(엑셀로 저장한 한글 CSV). */
export async function detectEncoding(path: string): Promise<"utf-8" | "euc-kr"> {
  const file = await open(path)
  try {
    const { bytesRead, buffer } = await file.read(Buffer.alloc(64 * 1024), 0, 64 * 1024, 0)
    // stream: true → 끝에서 잘린 글자는 오류로 보지 않는다
    new TextDecoder("utf-8", { fatal: true }).decode(buffer.subarray(0, bytesRead), { stream: true })
    return "utf-8"
  } catch {
    return "euc-kr" // WHATWG의 euc-kr = CP949
  } finally {
    await file.close()
  }
}

/** CSV를 한 줄씩(열 배열) 읽는다. 첫 줄은 머리글. 수백만 줄도 메모리에 다 올리지 않는다. */
export async function* readCsvRecords(path: string): AsyncGenerator<string[]> {
  const decoder = new TextDecoder(await detectEncoding(path))
  async function* text() {
    for await (const chunk of createReadStream(path)) yield decoder.decode(chunk as Buffer, { stream: true })
    const rest = decoder.decode()
    if (rest) yield rest
  }
  const parser = parse({ bom: true, relax_column_count: true, relax_quotes: true, skip_empty_lines: true })
  pipeline(Readable.from(text()), parser, () => {}) // 오류는 parser로 전해져 아래 반복에서 던진다
  for await (const record of parser) yield record as string[]
}
