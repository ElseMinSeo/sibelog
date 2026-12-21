import { defineConfig, devices } from "@playwright/test"

// 로컬 Supabase(npx supabase start)와 .env.local이 있어야 한다. 실행: npm run test:e2e
process.loadEnvFile(".env.local")

export default defineConfig({
  testDir: "tests/e2e",
  globalSetup: "./tests/e2e/global-setup.ts",
  timeout: 60_000,
  fullyParallel: true,
  workers: 2,
  reporter: [["list"]],
  use: {
    baseURL: "http://localhost:3000",
    locale: "ko-KR",
    timezoneId: "Asia/Seoul",
    trace: "off",
  },
  projects: [
    // 모바일 우선 (SPEC §7). 데스크톱은 깨지지 않는지만 본다.
    { name: "mobile", use: { ...devices["Pixel 7"] } },
    { name: "desktop", use: { ...devices["Desktop Chrome"], viewport: { width: 1280, height: 800 } }, grep: /@desktop/ },
  ],
  webServer: [
    // 영수증 글자 읽기용 가짜 Google Cloud Vision (receipt.spec.ts)
    { command: "node tests/e2e/fake-vision.mjs", url: "http://127.0.0.1:4010/", reuseExistingServer: true, timeout: 10_000 },
    {
      command: "npm run dev",
      url: "http://localhost:3000",
      reuseExistingServer: true,
      // 지도 시험용 가짜 키. 카카오 지도 스크립트는 테스트가 가로채서 진짜 카카오로 나가지 않는다 (public-data.spec.ts)
      // DEMO_LOGIN: 데모용 체험 로그인 버튼 (auth.spec.ts)
      // 영수증 글자 읽기는 가짜 서버로 보낸다. 이미 떠 있는 dev 서버를 다시 쓰면 이 값이 없어 영수증 시험이 실패한다
      env: {
        NEXT_PUBLIC_KAKAO_MAP_KEY: process.env.NEXT_PUBLIC_KAKAO_MAP_KEY || "e2e-map-key",
        DEMO_LOGIN: "1",
        GOOGLE_VISION_API_KEY: "e2e-vision-key",
        GOOGLE_VISION_ENDPOINT: "http://127.0.0.1:4010/v1/images:annotate",
        // 짝 비교를 늘 묻는다 (기본은 3번에 1번. tiers.spec.ts)
        PAIR_PROMPT_RATE: "1",
      },
      timeout: 120_000,
    },
  ],
})
