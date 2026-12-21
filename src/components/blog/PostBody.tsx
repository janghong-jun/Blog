import type { Json } from "@/types/database";
import { contentJsonToHtml, isTiptapDoc } from "@/lib/content/html";
import { TiptapStatic } from "@/components/editor/TiptapStatic";
import tiptapStyles from "@/components/editor/TiptapRenderer.module.scss";
import styles from "./PostBody.module.scss";

export function PostBody({ content }: { content: Json }) {
  const html = contentJsonToHtml(content);
  if (html !== null) {
    return (
      <div
        className={`${tiptapStyles.prose} ${styles.html}`}
        dangerouslySetInnerHTML={{ __html: html }}
      />
    );
  }
  if (isTiptapDoc(content)) {
    return <TiptapStatic content={content} />;
  }
  return <p className={styles.empty}>본문이 없습니다.</p>;
}