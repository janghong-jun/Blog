import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import type { Category, Post, PostWithRelations, Tag } from "@/types/database";

const FIELDS =
  "id, title, slug, excerpt, content, thumbnail_url, category_id, status, published_at, created_at, updated_at, view_count";

type PostTagLink = {
  post_id: string;
  tags: Tag | Tag[] | null;
};

function asCategory(
  value: Category | Category[] | null | undefined,
): Category | null {
  if (!value) return null;
  return Array.isArray(value) ? (value[0] ?? null) : value;
}

function tagsFromLink(link: PostTagLink): Tag[] {
  if (!link.tags) return [];
  return Array.isArray(link.tags) ? link.tags : [link.tags];
}

export async function fetchPublishedPostsClient(): Promise<PostWithRelations[]> {
  const client = getSupabaseBrowserClient();
  if (!client) return [];

  const { data, error } = await client
    .from("posts")
    .select(
      `${FIELDS}, categories(id, name, slug, description, sort_order, created_at)`,
    )
    .eq("status", "published")
    .order("published_at", { ascending: false });

  if (error) {
    console.error("fetchPublishedPostsClient", error.message);
    return [];
  }

  const rows = data ?? [];
  const postIds = rows.map((row) => row.id);
  const { data: links } = postIds.length
    ? await client
        .from("post_tags")
        .select("post_id, tags(id, name, slug, created_at)")
        .in("post_id", postIds)
    : { data: [] as PostTagLink[] };

  return rows.map((row) => {
    const record = row as unknown as PostWithRelations & {
      categories: Category | Category[] | null;
    };
    return {
      ...record,
      content: record.content ?? {},
      category: asCategory(record.categories),
      tags: ((links ?? []) as PostTagLink[])
        .filter((link) => link.post_id === record.id)
        .flatMap(tagsFromLink),
      is_featured: Boolean(record.is_featured),
    };
  });
}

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