import { CategoriesListClient } from "@/components/blog/CategoriesListClient";
import styles from "./page.module.scss";

export const metadata = { title: "카테고리" };

export default function CategoriesPage() {
  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <h1>카테고리</h1>
        <p className={styles.lead}>주제별로 글을 모아볼 수 있습니다.</p>
      </header>
      <CategoriesListClient />
    </div>
  );
}
