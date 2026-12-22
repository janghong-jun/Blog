import { SearchPanel } from "@/components/blog/SearchPanel";
import styles from "./page.module.scss";

export const metadata = { title: "검색" };

export default function SearchPage() {
  return (
    <div className={styles.page}>
      <h1 className={styles.title}>검색</h1>
      <p className={styles.lead}>헤더의 검색 버튼으로도 열 수 있습니다. (Ctrl+K)</p>
      <SearchPanel autoFocus />
    </div>
  );
}