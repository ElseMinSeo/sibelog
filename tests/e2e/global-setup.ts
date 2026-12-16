import { admin, E2E_MARK } from "./helpers"

/** 지난 e2e 실행이 남긴 사용자(익명 포함)·가게·신고를 지운다 (로컬 DB에서만, helpers.ts가 확인한다). */
export default async function globalSetup() {
  const { data, error } = await admin.auth.admin.listUsers({ perPage: 1000 })
  if (error) throw error
  // 체험 로그인 시험(demo-login.spec.ts)이 만든 익명 계정도 지운다
  const userIds = data.users
    .filter((u) => u.is_anonymous || (u.email?.startsWith("e2e-") && u.email.endsWith("@test.local")))
    .map((u) => u.id)

  // 지난 실행들에서 사용자가 지워지며 신고자가 비워진 신고도 지운다 (로컬 DB만)
  await admin.from("reports").delete().is("reporter_id", null)
  const like = `%${E2E_MARK}%`
  await admin.from("restaurants").update({ merged_into: null }).like("address", like)
  await admin.from("restaurants").delete().like("address", like)
  for (const id of userIds) {
    // 신고는 사용자를 지워도 남으므로(reporter_id만 비워짐) 먼저 지운다. 쌓이면 운영자 화면 50건을 넘는다
    await admin.from("reports").delete().eq("reporter_id", id)
    await admin.from("restaurants").update({ merged_into: null }).eq("created_by", id)
    await admin.from("restaurants").delete().eq("created_by", id)
    // 영수증 사진은 사용자를 지워도 저장소에 남으므로 같이 지운다
    const { data: photos } = await admin.storage.from("receipts").list(id, { limit: 1000 })
    if (photos?.length) await admin.storage.from("receipts").remove(photos.map((f) => `${id}/${f.name}`))
    await admin.auth.admin.deleteUser(id)
  }
}
