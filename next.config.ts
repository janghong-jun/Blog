import type { NextConfig } from "next";
import { existsSync, readFileSync } from "node:fs";

function loadOptionalEnvFile(fileName: string) {
  if (!existsSync(fileName)) return;
  const text = readFileSync(fileName, "utf8");
  for (const line of text.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq <= 0) continue;
    const key = trimmed.slice(0, eq).trim();
    const value = trimmed.slice(eq + 1).trim();
    if (key && process.env[key] === undefined) {
      process.env[key] = value;
    }
  }
}

loadOptionalEnvFile(".env.local");
loadOptionalEnvFile(".env local");

const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

const isProdBuild = process.env.NODE_ENV === "production";

const nextConfig: NextConfig = {
  // 개발: 새 글 slug 즉시 열기 / 배포: GitHub Pages 정적 export
  output: isProdBuild ? "export" : undefined,
  basePath: basePath || undefined,
  assetPrefix: basePath ? `${basePath}/` : undefined,
  images: {
    unoptimized: true,
  },
  trailingSlash: true,
  reactStrictMode: true,
};

export default nextConfig;