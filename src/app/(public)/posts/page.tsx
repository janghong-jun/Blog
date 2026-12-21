import type { Metadata } from "next";
import { PostsListClient } from "@/components/blog/PostsListClient";
import styles from "./page.module.scss";

export const metadata: Metadata = {
  title: "글 목록",
};

export default function PostsPage() {
  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <h1>글</h1>
        <p className={styles.lead}>기록과 생각을 모았습니다.</p>
      </header>
      <PostsListClient />
    </div>
  );
}