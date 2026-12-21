import { siteConfig } from "@/lib/env";

/** Path with basePath prefix for next/link and router */
export function withBasePath(path: string): string {
  const base = siteConfig.basePath.replace(/\/$/, "");
  const normalized = path.startsWith("/") ? path : `/${path}`;
  if (!base) return normalized;
  return `${base}${normalized}`;
}

/** Absolute URL for SEO / RSS */
export function absoluteUrl(path: string): string {
  const base = siteConfig.url.replace(/\/$/, "");
  return `${base}${withBasePath(path)}`;
}