import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import type { NextConfig } from "next";

const root = process.cwd();

/** CSP의 'sha256-…' 소스. 인라인 <script>·<style>의 내용을 그대로 해시한다. */
const sha256 = (text: string) => `'sha256-${createHash("sha256").update(text).digest("base64")}'`;

/**
 * sonner는 불러오는 순간 자기 CSS를 nonce 없는 <style>로 넣는다. 그 내용을 해시로 허용한다 (src/lib/csp.ts).
 * 빈 <style>을 먼저 붙이고 내용을 채우므로 빈 내용의 해시도 함께 넣는다 (빈 스타일은 아무 일도 하지 않는다).
 * 버전이 바뀌어도 빌드할 때마다 다시 계산한다. 못 찾으면 알림 모양이 깨진 채 배포되지 않게 빌드를 멈춘다.
 */
function sonnerStyleHashes() {
  const file = createRequire(path.join(root, "package.json")).resolve("sonner");
  const literal = readFileSync(file, "utf8").match(/__insertCSS\(("(?:[^"\\]|\\.)*")\)/)?.[1];
  if (!literal) throw new Error(`sonner의 CSS를 ${file}에서 찾지 못했습니다. CSP style-src 해시를 다시 확인하세요 (next.config.ts).`);
  return `${sha256("")} ${sha256(JSON.parse(literal))}`;
}

/** 연결이 끊겼을 때 서비스 워커가 보여 주는 public/offline.html. proxy를 거치지 않아 여기서 정책을 붙인다. */
function offlinePagePolicy() {
  const html = readFileSync(path.join(root, "public/offline.html"), "utf8");
  const hashes = (tag: string) =>
    [...html.matchAll(new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`, "g"))].map((m) => sha256(m[1])).join(" ") || "'none'";
  return `default-src 'none'; script-src ${hashes("script")}; style-src ${hashes("style")}; base-uri 'none'; form-action 'none'; frame-ancestors 'none'`;
}

const nextConfig: NextConfig = {
  // 응답마다 붙는 "X-Powered-By: Next.js"를 뺀다. 무엇으로 만든 사이트인지 알려 줄 필요가 없다.
  poweredByHeader: false,
  env: { CSP_STYLE_HASHES: sonnerStyleHashes() },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          // 내려 준 Content-Type대로만 해석한다 (올린 파일을 스크립트로 읽는 일을 막는다)
          { key: "X-Content-Type-Options", value: "nosniff" },
          // 다른 사이트가 이 사이트를 틀(iframe)에 넣지 못한다. 페이지 CSP의 frame-ancestors와 같은 뜻 (옛 브라우저용)
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        ],
      },
      // 페이지의 CSP는 요청마다 nonce를 새로 넣어야 해서 src/proxy.ts가 붙인다. 아래는 proxy를 거치지 않는 경로.
      { source: "/offline.html", headers: [{ key: "Content-Security-Policy", value: offlinePagePolicy() }] },
      {
        source: "/api/cron/:path*",
        headers: [{ key: "Content-Security-Policy", value: "default-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'" }],
      },
    ];
  },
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
