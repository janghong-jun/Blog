import Link from "next/link";
import { fetchCategories } from "@/features/categories/queries";
import styles from "./page.module.scss";

export const metadata = { title: "카테고리" };

export default async function CategoriesPage() {
  const categories = await fetchCategories();

  return (
    <div>
      <h1>카테고리</h1>
      <p className={styles.lead}>주제별로 글을 모아볼 수 있습니다.</p>
      <ul className={styles.list}>
        {categories.map((cat) => (
          <li key={cat.id}>
            <Link href={`/categories/${cat.slug}/`}>
              <span className={styles.name}>{cat.name}</span>
              {cat.description ? (
                <span className={styles.desc}>{cat.description}</span>
              ) : null}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}