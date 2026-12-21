import type { Json } from "@/types/database";

export const HTML_CONTENT_FORMAT = "html" as const;

export type PostContentHtml = {
  format: typeof HTML_CONTENT_FORMAT;
  html: string;
};

export function stripHtml(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function htmlToContentJson(html: string): PostContentHtml {
  return { format: HTML_CONTENT_FORMAT, html };
}

export function contentJsonToHtml(content: Json): string | null {
  if (!content || typeof content !== "object" || Array.isArray(content)) return null;
  const record = content as Record<string, unknown>;
  if (record.format === HTML_CONTENT_FORMAT && typeof record.html === "string") {
    return record.html;
  }
  return null;
}

export function isTiptapDoc(content: Json): boolean {
  if (!content || typeof content !== "object" || Array.isArray(content)) return false;
  return (content as { type?: string }).type === "doc";
}