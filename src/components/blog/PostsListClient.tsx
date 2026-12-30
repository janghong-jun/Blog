"use client";

import { useEffect, useState } from "react";
import { PostCard } from "@/components/blog/PostCard";
import { fetchPublishedPostsClient } from "@/features/posts/client-queries";
import type { PostWithRelations } from "@/types/database";
import { PostsPagination } from "@/components/blog/PostsPagination";
import { EmptyState } from "@/components/ui/EmptyState";
import styles from "./PostsListClient.module.scss";

const PAGE_SIZE = 10;

export function PostsListClient() {
  const [posts, setPosts] = useState<PostWithRelations[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    fetchPublishedPostsClient()
      .then((rows) => {
        if (!cancelled) setPosts(rows);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const totalPages = Math.max(1, Math.ceil(posts.length / PAGE_SIZE));
  const slice = posts.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  if (loading) return <p className={styles.status}>불러오는 중…</p>;
  if (posts.length === 0) {
    return <EmptyState message="아직 공개된 글이 없습니다." icon="file" />;
  }

  return (
    <div>
      <ul className={styles.list}>
        {slice.map((post) => (
          <PostCard key={post.id} post={post} />
        ))}
      </ul>
      <PostsPagination
        page={page}
        totalPages={totalPages}
        basePath="/posts/"
        onPageChange={setPage}
      />
    </div>
  );
}