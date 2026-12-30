import { lowlight } from "@/lib/content/lowlight";

type HastNode = {
  type: string;
  value?: string;
  tagName?: string;
  properties?: { className?: string | string[] };
  children?: HastNode[];
};

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function decodeHtml(value: string): string {
  return value
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#x27;/g, "'")
    .replace(/&amp;/g, "&");
}

export function splitHighlightText(text: string): string[] {
  return text.split(/(\s+)/).filter((part) => part.length > 0);
}

export function isHighlightWhitespace(text: string): boolean {
  return /^\s+$/.test(text);
}

function classNames(value: string | string[] | undefined): string[] {
  if (!value) return [];
  return Array.isArray(value) ? value : value.split(/\s+/).filter(Boolean);
}

function hastToHtml(node: HastNode, inherited: string[] = []): string {
  if (node.type === "text") {
    return splitHighlightText(node.value ?? "")
      .map((part) => {
        const escaped = escapeHtml(part);
        if (!inherited.length || isHighlightWhitespace(part)) return escaped;
        return `<span class="${escapeHtml(inherited.join(" "))}">${escaped}</span>`;
      })
      .join("");
  }
  if (node.type === "root" || node.type === "element") {
    const next = node.type === "element"
      ? [...inherited, ...classNames(node.properties?.className)]
      : inherited;
    return (node.children ?? []).map((child) => hastToHtml(child, next)).join("");
  }
  return "";
}

export function highlightCode(code: string, language?: string | null): string {
  const lang = language?.trim();
  if (!lang || lang === "plaintext" || !lowlight.registered(lang)) {
    return escapeHtml(code);
  }
  try {
    return hastToHtml(lowlight.highlight(lang, code) as HastNode);
  } catch {
    return escapeHtml(code);
  }
}

export function highlightHtml(html: string): string {
  return html.replace(
    /<pre><code(?:\s+class="language-([^"]+)")?>([\s\S]*?)<\/code><\/pre>/gi,
    (_match, language: string | undefined, inner: string) => {
      const lang = language?.trim();
      const highlighted = highlightCode(decodeHtml(inner), lang);
      const className = lang ? `hljs language-${lang}` : "hljs";
      return `<pre><code class="${className}">${highlighted}</code></pre>`;
    },
  );
}
