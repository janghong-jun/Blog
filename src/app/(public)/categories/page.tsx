import Link from "next/link";
import { fetchCategoriesWithCounts } from "@/features/categories/queries";
import { EmptyState } from "@/components/ui/EmptyState";
import styles from "./page.module.scss";

export const metadata = { title: "카테고리" };

export default async function CategoriesPage() {
  const categories = await fetchCategoriesWithCounts();

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <h1>카테고리</h1>
        <p className={styles.lead}>주제별로 글을 모아볼 수 있습니다.</p>
      </header>
      {categories.length === 0 ? (
        <EmptyState message="카테고리가 없습니다." icon="inbox" />
      ) : (
        <ul className={styles.list}>
          {categories.map((cat) => (
            <li key={cat.id}>
              <Link href={`/categories/${cat.slug}/`}>
                <span className={styles.row}>
                  <span className={styles.name}>{cat.name}</span>
                  <span className={styles.count}>
                    <span className="visually-hidden">글 </span>
                    {cat.postCount}개
                  </span>
                </span>
                {cat.description ? (
                  <span className={styles.desc}>{cat.description}</span>
                ) : null}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}