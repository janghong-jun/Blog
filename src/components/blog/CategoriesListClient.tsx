"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { EmptyState } from "@/components/ui/EmptyState";
import { fetchCategoriesWithCountsClient } from "@/features/categories/client-queries";
import type { CategoryWithCount } from "@/features/categories/queries";
import styles from "@/app/(public)/categories/page.module.scss";

export function CategoriesListClient() {
  const [categories, setCategories] = useState<CategoryWithCount[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    fetchCategoriesWithCountsClient()
      .then((rows) => {
        if (!cancelled) setCategories(rows);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (loading) {
    return <p className="page-status">불러오는 중…</p>;
  }

  if (categories.length === 0) {
    return <EmptyState message="카테고리가 없습니다." icon="inbox" />;
  }

  return (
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
  );
}
