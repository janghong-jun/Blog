"use client";

import styles from "./PostsPagination.module.scss";

interface PostsPaginationProps {
  page: number;
  totalPages: number;
  basePath?: string;
  onPageChange?: (page: number) => void;
}

export function PostsPagination({
  page,
  totalPages,
  onPageChange,
}: PostsPaginationProps) {
  if (totalPages <= 1) return null;

  return (
    <nav className={styles.nav} aria-label="페이지네이션">
      {page > 1 ? (
        <button type="button" className={styles.btn} onClick={() => onPageChange?.(page - 1)}>
          이전
        </button>
      ) : (
        <span />
      )}
      <span className={styles.pageInfo} aria-current="page">
        <span className="visually-hidden">현재 페이지</span> {page} / {totalPages}
      </span>
      {page < totalPages ? (
        <button type="button" className={styles.btn} onClick={() => onPageChange?.(page + 1)}>
          다음
        </button>
      ) : (
        <span />
      )}
    </nav>
  );
}