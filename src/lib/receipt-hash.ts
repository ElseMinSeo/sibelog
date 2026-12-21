import sharp from "sharp"

/** 옆 칸과 밝기 차이가 이보다 작으면 '같다'로 본다. 종이처럼 고른 면에서 비트가 흔들리지 않게 (합성 영수증으로 정한 값). */
const FLAT = 8

/**
 * 영수증 사진 지문 (차이 해시 512비트, 16진수 128자). 사진을 17×16 회색으로 줄여, 칸마다 오른쪽 칸이 확실히 밝은지·어두운지를 두 비트로 적는다.
 * 다시 저장하거나 줄이거나 밝기·글자를 조금 고친 사진은 몇 비트만 다르다. 잘라 내거나 기울인 사진은 많이 달라져 잡지 못한다.
 * 비교는 DB가 한다 (receipt_flags, 20261221000001). 사진을 못 읽으면 null (형식은 앞에서 확인했으니 드물다).
 */
export async function receiptFingerprint(bytes: Uint8Array): Promise<string | null> {
  try {
    const { data, info } = await sharp(bytes)
      .flatten({ background: "#ffffff" })
      .grayscale()
      .resize(17, 16, { fit: "fill" })
      .raw()
      .toBuffer({ resolveWithObject: true })
    const at = (x: number, y: number) => data[(y * 17 + x) * info.channels]
    let hex = ""
    for (let y = 0; y < 16; y += 1) {
      for (let x = 0; x < 16; x += 2) {
        let nibble = 0
        for (const cx of [x, x + 1]) {
          const diff = at(cx + 1, y) - at(cx, y)
          nibble = (nibble << 2) | (diff > FLAT ? 2 : 0) | (diff < -FLAT ? 1 : 0)
        }
        hex += nibble.toString(16)
      }
    }
    return hex
  } catch (error) {
    console.error("receiptFingerprint", error)
    return null
  }
}
