"use client";

import { useEffect, useState } from "react";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import type { PostWithRelations } from "@/types/database";
import { PostCard } from "@/components/blog/PostCard";
import { EmptyState } from "@/components/ui/EmptyState";

export function TagPostsClient({ tagSlug }: { tagSlug: string }) {
  const [posts, setPosts] = useState<PostWithRelations[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const client = getSupabaseBrowserClient();
    if (!client) {
      setLoading(false);
      return;
    }

    (async () => {
      const { data: tag } = await client
        .from("tags")
        .select("id")
        .eq("slug", tagSlug)
        .maybeSingle();
      if (!tag) {
        setLoading(false);
        return;
      }
      const { data: links } = await client
        .from("post_tags")
        .select("post_id")
        .eq("tag_id", tag.id);
      const ids = (links ?? []).map((l) => l.post_id);
      if (ids.length === 0) {
        setLoading(false);
        return;
      }
      const { data } = await client
        .from("posts")
        .select(
          "id, title, slug, excerpt, content, thumbnail_url, category_id, status, published_at, created_at, updated_at, view_count",
        )
        .in("id", ids)
        .eq("status", "published")
        .order("published_at", { ascending: false });
      setPosts((data ?? []) as PostWithRelations[]);
      setLoading(false);
    })();
  }, [tagSlug]);

  if (loading) return <p className="page-status">불러오는 중…</p>;
  if (posts.length === 0) return <EmptyState message="이 태그의 글이 없습니다." icon="file" />;

  return (
    <ul>
      {posts.map((post) => (
        <PostCard key={post.id} post={post} />
      ))}
    </ul>
  );
}