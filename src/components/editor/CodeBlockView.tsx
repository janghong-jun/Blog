"use client";

import { NodeViewContent, NodeViewWrapper, type ReactNodeViewProps } from "@tiptap/react";
import styles from "./TiptapEditor.module.scss";

const CODE_LANGUAGES = [
  "plaintext",
  "javascript",
  "typescript",
  "tsx",
  "jsx",
  "css",
  "scss",
  "html",
  "json",
  "bash",
  "sql",
  "markdown",
  "python",
] as const;

export function CodeBlockView({ node, updateAttributes }: ReactNodeViewProps) {
  const language = typeof node.attrs.language === "string" && node.attrs.language
    ? node.attrs.language
    : "plaintext";
  const languages = (CODE_LANGUAGES as readonly string[]).includes(language)
    ? CODE_LANGUAGES
    : [language, ...CODE_LANGUAGES];

  return (
    <NodeViewWrapper className={styles.codeBlock}>
      <div className={styles.codeBlockBar} contentEditable={false}>
        <select
          className={styles.langSelect}
          aria-label="코드 언어"
          value={language}
          onMouseDown={(event) => event.stopPropagation()}
          onChange={(event) => updateAttributes({ language: event.target.value })}
        >
          {languages.map((lang) => (
            <option key={lang} value={lang}>
              {lang}
            </option>
          ))}
        </select>
      </div>
      <pre>
        <NodeViewContent as="code" className={language === "plaintext" ? undefined : `language-${language}`} />
      </pre>
    </NodeViewWrapper>
  );
}
