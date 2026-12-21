import { SearchPageClient } from "@/components/blog/SearchPageClient";
import styles from "./page.module.scss";

export const metadata = { title: "검색" };

export default function SearchPage() {
  return (
    <div className={styles.page}>
      <h1 className={styles.title}>검색</h1>
      <p className={styles.lead}>제목, 요약, 본문, 태그 이름을 한 번에 찾습니다.</p>
      <SearchPageClient />
    </div>
  );
}