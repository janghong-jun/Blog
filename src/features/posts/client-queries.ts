import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import type { Category, Post, PostWithRelations, Tag } from "@/types/database";

const FIELDS =
  "id, title, slug, excerpt, content, thumbnail_url, category_id, status, published_at, created_at, updated_at, view_count";

export async function fetchPublishedPostBySlugClient(
  slug: string,
): Promise<PostWithRelations | null> {
  const client = getSupabaseBrowserClient();
  if (!client || !slug.trim()) return null;

  const { data, error } = await client
    .from("posts")
    .select(FIELDS)
    .eq("slug", slug.trim())
    .eq("status", "published")
    .maybeSingle();

  if (error || !data) return null;

  const post = data as Post;
  let category: Category | null = null;
  if (post.category_id) {
    const { data: cat } = await client.from("categories").select("*").eq("id", post.category_id).maybeSingle();
    category = (cat as Category) ?? null;
  }

  const { data: ptRows } = await client.from("post_tags").select("tag_id").eq("post_id", post.id);
  const tagIds = (ptRows ?? []).map((r) => r.tag_id);
  let tags: Tag[] = [];
  if (tagIds.length) {
    const { data: tagData } = await client.from("tags").select("*").in("id", tagIds);
    tags = (tagData ?? []) as Tag[];
  }

  return { ...post, category, tags, is_featured: false };
}