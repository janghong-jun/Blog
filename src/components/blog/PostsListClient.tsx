"use client";

import { useEffect, useState } from "react";
import { PostCard } from "@/components/blog/PostCard";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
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
    const client = getSupabaseBrowserClient();
    if (!client) {
      setLoading(false);
      return;
    }

    (async () => {
      setLoading(true);
      const { data, error } = await client
        .from("posts")
        .select(
          "id, title, slug, excerpt, content, thumbnail_url, category_id, status, published_at, created_at, updated_at, view_count, categories(id, name, slug, description, sort_order, created_at)",
        )
        .eq("status", "published")
        .order("published_at", { ascending: false });

      const postIds = (data ?? []).map((row) => row.id);
      const { data: links } = postIds.length
        ? await client.from("post_tags").select("post_id, tags(id, name, slug, created_at)").in("post_id", postIds)
        : { data: [] as { post_id: string; tags: { id: string; name: string; slug: string; created_at: string } | { id: string; name: string; slug: string; created_at: string }[] | null }[] };

      if (error) {
        console.error(error);
        setPosts([]);
      } else {
        setPosts(
          (data ?? []).map((row) => {
            const r = row as unknown as PostWithRelations & {
              categories: PostWithRelations["category"] | PostWithRelations["category"][] | null;
            };
            const category = Array.isArray(r.categories)
              ? r.categories[0] ?? null
              : r.categories ?? null;
            const tags = (links ?? [])
              .filter((link) => link.post_id === r.id)
              .flatMap((link) => {
                if (!link.tags) return [];
                return Array.isArray(link.tags) ? link.tags : [link.tags];
              });
            return {
              ...r,
              content: r.content ?? {},
              category,
              tags,
            };
          }),
        );
      }
      setLoading(false);
    })();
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