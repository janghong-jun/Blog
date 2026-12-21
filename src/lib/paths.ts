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

/** 공개 글 보기 — 정적 배포 후에도 동작 (next/link·router용, basePath는 Next가 붙임) */
export function postViewHref(slug: string): string {
  return `/posts/view/?slug=${encodeURIComponent(slug)}`;
}

export function postViewAbsoluteUrl(slug: string): string {
  return absoluteUrl(`/posts/view/?slug=${encodeURIComponent(slug)}`);
}