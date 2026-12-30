import type { CSSProperties, ReactNode } from "react";
import type { Json } from "@/types/database";
import { CodeCopyButton } from "@/components/editor/CodeCopyButton";
import { highlightCode } from "@/lib/content/highlight";
import { EmptyState } from "@/components/ui/EmptyState";
import styles from "./TiptapRenderer.module.scss";

interface Node {
  type?: string;
  text?: string;
  attrs?: Record<string, unknown>;
  marks?: { type: string; attrs?: Record<string, unknown> }[];
  content?: Node[];
}

function asNode(value: Json): Node | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as Node;
}

function safeHref(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const href = value.trim();
  if (/^(https?:|mailto:|\/|#)/i.test(href)) return href;
  return undefined;
}

function safeSrc(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const src = value.trim();
  if (/^(https?:|\/)/i.test(src)) return src;
  return undefined;
}

function textContent(node: Node): string {
  if (node.text) return node.text;
  return (node.content ?? []).map(textContent).join("");
}

function renderMarks(text: string, marks: Node["marks"], key: string): ReactNode {
  let node: ReactNode = text;
  for (const mark of marks ?? []) {
    if (mark.type === "bold") node = <strong key={`${key}-b`}>{node}</strong>;
    else if (mark.type === "italic") node = <em key={`${key}-i`}>{node}</em>;
    else if (mark.type === "underline") node = <u key={`${key}-u`}>{node}</u>;
    else if (mark.type === "strike") node = <s key={`${key}-s`}>{node}</s>;
    else if (mark.type === "code") node = <code key={`${key}-c`}>{node}</code>;
    else if (mark.type === "highlight") {
      const color = typeof mark.attrs?.color === "string" ? mark.attrs.color : undefined;
      node = (
        <mark key={`${key}-h`} style={color ? { backgroundColor: color } : undefined}>
          {node}
        </mark>
      );
    } else if (mark.type === "textStyle") {
      const color = typeof mark.attrs?.color === "string" ? mark.attrs.color : undefined;
      node = (
        <span key={`${key}-t`} style={color ? { color } : undefined}>
          {node}
        </span>
      );
    } else if (mark.type === "link") {
      const href = safeHref(mark.attrs?.href);
      node = href ? (
        <a key={`${key}-l`} href={href} rel="noopener noreferrer">
          {node}
        </a>
      ) : (
        node
      );
    }
  }
  return node;
}

function alignStyle(attrs?: Record<string, unknown>): CSSProperties | undefined {
  const align = attrs?.textAlign;
  if (align === "left" || align === "center" || align === "right" || align === "justify") {
    return { textAlign: align };
  }
  return undefined;
}

function renderChildren(node: Node, key: string): ReactNode {
  return (node.content ?? []).map((child, index) => renderNode(child, `${key}-${index}`));
}

function renderNode(node: Node, key: string): ReactNode {
  switch (node.type) {
    case "doc":
      return <>{renderChildren(node, key)}</>;
    case "paragraph":
      return (
        <p key={key} style={alignStyle(node.attrs)}>
          {renderChildren(node, key)}
        </p>
      );
    case "heading": {
      const level = Number(node.attrs?.level ?? 2);
      const Tag = (level === 1 ? "h1" : level === 3 ? "h3" : "h2") as "h1" | "h2" | "h3";
      return (
        <Tag key={key} style={alignStyle(node.attrs)}>
          {renderChildren(node, key)}
        </Tag>
      );
    }
    case "bulletList":
      return <ul key={key}>{renderChildren(node, key)}</ul>;
    case "orderedList":
      return <ol key={key}>{renderChildren(node, key)}</ol>;
    case "listItem":
      return <li key={key}>{renderChildren(node, key)}</li>;
    case "taskList":
      return (
        <ul key={key} data-type="taskList">
          {renderChildren(node, key)}
        </ul>
      );
    case "taskItem":
      return (
        <li key={key} data-type="taskItem">
          <input type="checkbox" checked={Boolean(node.attrs?.checked)} readOnly disabled />
          <div>{renderChildren(node, key)}</div>
        </li>
      );
    case "blockquote":
      return <blockquote key={key}>{renderChildren(node, key)}</blockquote>;
    case "codeBlock": {
      const code = textContent(node);
      const language = typeof node.attrs?.language === "string" ? node.attrs.language : undefined;
      return (
        <div key={key} className={styles.codeWrap}>
          <div className={styles.codeBar}>
            <span>{language ?? "code"}</span>
            <CodeCopyButton code={code} />
          </div>
          <pre>
            <code
              className={language ? `hljs language-${language}` : "hljs"}
              dangerouslySetInnerHTML={{ __html: highlightCode(code, language) }}
            />
          </pre>
        </div>
      );
    }
    case "horizontalRule":
      return <hr key={key} />;
    case "hardBreak":
      return <br key={key} />;
    case "image": {
      const src = safeSrc(node.attrs?.src);
      if (!src) return null;
      const alt = typeof node.attrs?.alt === "string" ? node.attrs.alt : "";
      const caption = typeof node.attrs?.caption === "string" ? node.attrs.caption : "";
      const width = typeof node.attrs?.width === "string" ? node.attrs.width : undefined;
      const align = typeof node.attrs?.align === "string" ? node.attrs.align : "center";
      return (
        <figure key={key} className={`${styles.figure} align-${align}`}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={src} alt={alt} style={width ? { width } : undefined} />
          {caption ? <figcaption>{caption}</figcaption> : null}
        </figure>
      );
    }
    case "table":
      return (
        <table key={key}>
          <tbody>{renderChildren(node, key)}</tbody>
        </table>
      );
    case "tableRow":
      return <tr key={key}>{renderChildren(node, key)}</tr>;
    case "tableHeader":
      return <th key={key}>{renderChildren(node, key)}</th>;
    case "tableCell":
      return <td key={key}>{renderChildren(node, key)}</td>;
    case "text":
      return <span key={key}>{renderMarks(node.text ?? "", node.marks, key)}</span>;
    default:
      return <div key={key}>{renderChildren(node, key)}</div>;
  }
}

export function TiptapStatic({ content }: { content: Json }) {
  const node = asNode(content);
  if (!node || !node.content || node.content.length === 0) {
    return <EmptyState message="본문이 없습니다." icon="file" compact />;
  }
  return <div className={styles.prose}>{renderNode(node, "doc")}</div>;
}
