import type { Json } from "@/types/database";
import { contentJsonToHtml, isTiptapDoc } from "@/lib/content/html";
import { highlightHtml } from "@/lib/content/highlight";
import { TiptapStatic } from "@/components/editor/TiptapStatic";
import tiptapStyles from "@/components/editor/TiptapRenderer.module.scss";
import { EmptyState } from "@/components/ui/EmptyState";
import styles from "./PostBody.module.scss";

export function PostBody({ content }: { content: Json }) {
  const html = contentJsonToHtml(content);
  if (html !== null) {
    return (
      <div
        className={`${tiptapStyles.prose} ${styles.html}`}
        dangerouslySetInnerHTML={{ __html: highlightHtml(html) }}
      />
    );
  }
  if (isTiptapDoc(content)) {
    return <TiptapStatic content={content} />;
  }
  return <EmptyState message="본문이 없습니다." icon="file" compact />;
}