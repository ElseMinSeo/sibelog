import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // 영수증 사진을 서버 액션으로 받는다. 브라우저가 줄여 보내 보통 0.5MB 아래지만, 줄이지 못한 사진(3.5MB까지)도 받게.
  experimental: { serverActions: { bodySizeLimit: "4mb" } },
  // 입맛 리포트 카드(src/app/me/taste-card)가 실행 중에 읽는 글꼴. 경로를 읽는 코드라 자동 추적이 못 찾을 수 있어 직접 싣는다
  outputFileTracingIncludes: {
    "/me/taste-card": ["./node_modules/pretendard/dist/web/static/woff-subset/Pretendard-{Regular,Bold}.subset.woff"],
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
