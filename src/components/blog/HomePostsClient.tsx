"use client";

import { useEffect, useState } from "react";
import { PostCard } from "@/components/blog/PostCard";
import { EmptyState } from "@/components/ui/EmptyState";
import { fetchPublishedPostsClient } from "@/features/posts/client-queries";
import type { PostWithRelations } from "@/types/database";
import styles from "@/app/(public)/page.module.scss";

export function HomePostsClient() {
  const [posts, setPosts] = useState<PostWithRelations[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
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

  if (loading) {
    return <p className="page-status">불러오는 중…</p>;
  }

  if (posts.length === 0) {
    return <EmptyState message="아직 공개된 글이 없습니다." icon="file" />;
  }

  return (
    <>
      <ul className={styles.list} aria-label="글 목록">
        {posts.map((post) => (
          <PostCard key={post.id} post={post} />
        ))}
      </ul>
      <p className={styles.count} role="status">
        전체 글 {posts.length}개
      </p>
    </>
  );
}
