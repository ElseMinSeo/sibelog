import "server-only"

// 영수증 글자 읽기: Google Cloud Vision (매달 1,000건 무료, 그 뒤 1,000건에 1.5달러, docs/plans/2026-12-16-receipt.md).
// GOOGLE_VISION_API_KEY가 없으면 읽지 않고, 영수증은 모두 운영자 확인으로 간다.
// GOOGLE_VISION_ENDPOINT는 e2e가 가짜 서버(tests/e2e/fake-vision.mjs)로 돌릴 때만 쓴다.

const ENDPOINT = "https://vision.googleapis.com/v1/images:annotate"

type VisionResponse = { responses?: { fullTextAnnotation?: { text?: string }; error?: { message?: string } }[] }

/** 사진 속 글자 전부. 키가 없거나 읽지 못하면 null (그때는 운영자가 본다). */
export async function readReceiptText(image: Uint8Array): Promise<string | null> {
  const key = process.env.GOOGLE_VISION_API_KEY
  if (!key) return null
  try {
    const res = await fetch(process.env.GOOGLE_VISION_ENDPOINT || ENDPOINT, {
      method: "POST",
      // 키는 주소가 아니라 머리글로 보낸다 (주소는 여러 곳의 기록에 남는다)
      headers: { "content-type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({
        requests: [
          {
            image: { content: Buffer.from(image).toString("base64") },
            features: [{ type: "DOCUMENT_TEXT_DETECTION" }],
            imageContext: { languageHints: ["ko"] },
          },
        ],
      }),
      signal: AbortSignal.timeout(10_000),
      cache: "no-store",
    })
    if (!res.ok) {
      console.error("readReceiptText status", res.status)
      return null
    }
    const first = ((await res.json()) as VisionResponse).responses?.[0]
    if (!first || first.error) {
      console.error("readReceiptText", first?.error?.message ?? "no response")
      return null
    }
    return first.fullTextAnnotation?.text ?? ""
  } catch (e) {
    console.error("readReceiptText", e)
    return null
  }
}
