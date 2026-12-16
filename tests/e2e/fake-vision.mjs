import { createServer } from "node:http"

// e2e 전용 가짜 Google Cloud Vision (receipt.spec.ts). 진짜 Google로 나가지 않게 앱이 이쪽을 부른다 (playwright.config.ts).
// POST /__next: 다음 사진에서 '읽은' 것으로 돌려줄 글자. GET /__last: 마지막으로 받은 사진이 JPEG였는지 (브라우저가 줄였는지).
const PORT = Number(process.env.FAKE_VISION_PORT || 4010)
let nextText = ""
let last = null

function read(req) {
  return new Promise((resolve, reject) => {
    let body = ""
    req.setEncoding("utf8")
    req.on("data", (chunk) => (body += chunk))
    req.on("end", () => resolve(body))
    req.on("error", reject)
  })
}

createServer(async (req, res) => {
  const send = (status, body) => {
    res.writeHead(status, { "content-type": "application/json" })
    res.end(JSON.stringify(body))
  }
  if (req.method === "GET" && req.url === "/") return send(200, { ok: true })
  if (req.method === "GET" && req.url === "/__last") return send(200, last)
  if (req.method === "POST" && req.url === "/__next") {
    nextText = await read(req)
    return send(200, { ok: true })
  }
  if (req.method === "POST" && req.url === "/v1/images:annotate") {
    if (req.headers["x-goog-api-key"] !== "e2e-vision-key") return send(403, { error: { message: "bad key" } })
    const request = JSON.parse(await read(req)).requests?.[0]
    if (!request?.image?.content || request.features?.[0]?.type !== "DOCUMENT_TEXT_DETECTION") return send(400, { error: { message: "bad request" } })
    const bytes = Buffer.from(request.image.content, "base64")
    last = { jpeg: bytes[0] === 0xff && bytes[1] === 0xd8, size: bytes.length, languageHints: request.imageContext?.languageHints ?? [] }
    return send(200, { responses: [{ fullTextAnnotation: { text: nextText } }] })
  }
  send(404, {})
}).listen(PORT, "127.0.0.1")
