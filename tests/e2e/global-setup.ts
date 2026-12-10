import { admin, E2E_MARK } from "./helpers"

/** 지난 e2e 실행이 남긴 사용자(익명 포함)·가게를 지운다 (로컬 DB에서만, helpers.ts가 확인한다). */
export default async function globalSetup() {
  const { data, error } = await admin.auth.admin.listUsers({ perPage: 1000 })
  if (error) throw error
  // 체험 로그인 시험(demo-login.spec.ts)이 만든 익명 계정도 지운다
  const userIds = data.users
    .filter((u) => u.is_anonymous || (u.email?.startsWith("e2e-") && u.email.endsWith("@test.local")))
    .map((u) => u.id)

  const like = `%${E2E_MARK}%`
  await admin.from("restaurants").update({ merged_into: null }).like("address", like)
  await admin.from("restaurants").delete().like("address", like)
  for (const id of userIds) {
    await admin.from("restaurants").update({ merged_into: null }).eq("created_by", id)
    await admin.from("restaurants").delete().eq("created_by", id)
    await admin.auth.admin.deleteUser(id)
  }
}
