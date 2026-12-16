import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // 영수증 사진을 서버 액션으로 받는다. 브라우저가 줄여 보내 보통 0.5MB 아래지만, 줄이지 못한 사진(3.5MB까지)도 받게.
  experimental: { serverActions: { bodySizeLimit: "4mb" } },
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
