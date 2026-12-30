"use client";

import { useEffect, useState } from "react";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import type { PostWithRelations } from "@/types/database";
import { PostCard } from "@/components/blog/PostCard";
import { EmptyState } from "@/components/ui/EmptyState"
import styles from "./CategoryPostsClient.module.scss";;

export function CategoryPostsClient({ categoryId }: { categoryId: string }) {
  const [posts, setPosts] = useState<PostWithRelations[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const client = getSupabaseBrowserClient();
    if (!client) {
      setLoading(false);
      return;
    }
    client
      .from("posts")
      .select(
        "id, title, slug, excerpt, content, thumbnail_url, category_id, status, published_at, created_at, updated_at, view_count",
      )
      .eq("category_id", categoryId)
      .eq("status", "published")
      .order("published_at", { ascending: false })
      .then(({ data }) => {
        setPosts((data ?? []) as PostWithRelations[]);
        setLoading(false);
      });
  }, [categoryId]);

  if (loading) return <p className="page-status">불러오는 중…</p>;
  if (posts.length === 0) {
    return <EmptyState message="이 카테고리에 공개된 글이 없습니다." icon="file" />;
  }

  return (
    <ul className={styles.list}>
      {posts.map((post) => (
        <PostCard key={post.id} post={post} />
      ))}
    </ul>
  );
}