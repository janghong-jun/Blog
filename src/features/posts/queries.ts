import { createSupabaseClient } from "@/lib/supabase/client";
import type { Post, PostWithRelations, Category, Tag } from "@/types/database";

const POST_PUBLIC_FIELDS =
  "id, title, slug, excerpt, content, thumbnail_url, category_id, status, published_at, created_at, updated_at, view_count";

function asPosts(rows: Record<string, unknown>[]): Post[] {
  return rows.map((row) => ({
    ...(row as unknown as Post),
    is_featured: Boolean(row.is_featured),
  }));
}

async function postsSupportFeatured(client: NonNullable<ReturnType<typeof createSupabaseClient>>): Promise<boolean> {
  const { error } = await client.from("posts").select("is_featured").limit(1);
  return !error;
}

async function attachRelations(
  posts: Post[],
): Promise<PostWithRelations[]> {
  const client = createSupabaseClient();
  if (!client || posts.length === 0) {
    return posts.map((p) => ({ ...p, category: null, tags: [] }));
  }

  const categoryIds = [...new Set(posts.map((p) => p.category_id).filter(Boolean))] as string[];
  const postIds = posts.map((p) => p.id);

  const [categoriesRes, postTagsRes] = await Promise.all([
    categoryIds.length
      ? client.from("categories").select("*").in("id", categoryIds)
      : Promise.resolve({ data: [] as Category[] }),
    client.from("post_tags").select("post_id, tag_id").in("post_id", postIds),
  ]);

  const categories = new Map(
    (categoriesRes.data ?? []).map((c) => [c.id, c as Category]),
  );

  const tagIds = [...new Set((postTagsRes.data ?? []).map((pt) => pt.tag_id))];
  const tagsRes = tagIds.length
    ? await client.from("tags").select("*").in("id", tagIds)
    : { data: [] as Tag[] };
  const tagsById = new Map((tagsRes.data ?? []).map((t) => [t.id, t as Tag]));

  const tagsByPost = new Map<string, Tag[]>();
  for (const row of postTagsRes.data ?? []) {
    const tag = tagsById.get(row.tag_id);
    if (!tag) continue;
    const list = tagsByPost.get(row.post_id) ?? [];
    list.push(tag);
    tagsByPost.set(row.post_id, list);
  }

  return posts.map((post) => ({
    ...post,
    category: post.category_id ? categories.get(post.category_id) ?? null : null,
    tags: tagsByPost.get(post.id) ?? [],
  }));
}

export async function fetchFeaturedPosts(limit = 3): Promise<PostWithRelations[]> {
  const client = createSupabaseClient();
  if (!client) return [];
  const hasFeatured = await postsSupportFeatured(client);
  if (!hasFeatured) {
    return fetchPublishedPosts({ limit });
  }
  const fields = `${POST_PUBLIC_FIELDS}, is_featured`;
  const { data, error } = await client
    .from("posts")
    .select(fields)
    .eq("status", "published")
    .eq("is_featured", true)
    .order("published_at", { ascending: false })
    .limit(limit);
  if (error) {
    console.error("fetchFeaturedPosts", error.message);
    return [];
  }
  return attachRelations(asPosts((data ?? []) as Record<string, unknown>[]));
}

export async function fetchPublishedPosts(options?: {
  limit?: number;
  offset?: number;
}): Promise<PostWithRelations[]> {
  const client = createSupabaseClient();
  if (!client) return [];

  let query = client
    .from("posts")
    .select(POST_PUBLIC_FIELDS)
    .eq("status", "published")
    .order("published_at", { ascending: false });

  if (options?.limit) query = query.limit(options.limit);
  if (options?.offset) query = query.range(options.offset, options.offset + (options.limit ?? 10) - 1);

  const { data, error } = await query;
  if (error) {
    console.error("fetchPublishedPosts", error.message);
    return [];
  }
  return attachRelations(asPosts((data ?? []) as Record<string, unknown>[]));
}

export async function fetchSetupIssue(): Promise<string | null> {
  const client = createSupabaseClient();
  if (!client) return "Supabase 환경 변수가 설정되지 않았습니다.";
  const { error } = await client.from("posts").select("id").limit(1);
  if (!error) return null;
  if (error.message.includes("schema cache") || error.message.includes("does not exist")) {
    return "Supabase 테이블이 아직 없습니다. docs/ADMIN_SETUP.md의 SQL을 순서대로 실행해 주세요.";
  }
  return error.message;
}

export async function fetchPublishedSlugs(): Promise<string[]> {
  const client = createSupabaseClient();
  if (!client) return [];
  const { data, error } = await client
    .from("posts")
    .select("slug")
    .eq("status", "published");
  if (error) return [];
  return (data ?? []).map((r) => r.slug);
}

export async function fetchPostBySlug(slug: string): Promise<PostWithRelations | null> {
  const client = createSupabaseClient();
  if (!client) return null;
  const { data, error } = await client
    .from("posts")
    .select(POST_PUBLIC_FIELDS)
    .eq("slug", slug)
    .eq("status", "published")
    .maybeSingle();
  if (error || !data) return null;
  const [withRel] = await attachRelations(asPosts([data as Record<string, unknown>]));
  return withRel ?? null;
}

export async function fetchAdjacentPosts(slug: string): Promise<{
  prev: Post | null;
  next: Post | null;
}> {
  const client = createSupabaseClient();
  if (!client) return { prev: null, next: null };

  const current = await fetchPostBySlug(slug);
  if (!current?.published_at) return { prev: null, next: null };

  const [prevRes, nextRes] = await Promise.all([
    client
      .from("posts")
      .select("id, title, slug, excerpt, thumbnail_url, category_id, status, published_at, created_at, updated_at, view_count")
      .eq("status", "published")
      .lt("published_at", current.published_at)
      .order("published_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
    client
      .from("posts")
      .select("id, title, slug, excerpt, thumbnail_url, category_id, status, published_at, created_at, updated_at, view_count")
      .eq("status", "published")
      .gt("published_at", current.published_at)
      .order("published_at", { ascending: true })
      .limit(1)
      .maybeSingle(),
  ]);

  return {
    prev: prevRes.data ? (prevRes.data as Post) : null,
    next: nextRes.data ? (nextRes.data as Post) : null,
  };
}

export async function fetchRelatedPosts(
  postId: string,
  categoryId: string | null,
  limit = 3,
): Promise<PostWithRelations[]> {
  if (!categoryId) return [];
  const client = createSupabaseClient();
  if (!client) return [];
  const { data } = await client
    .from("posts")
    .select(POST_PUBLIC_FIELDS)
    .eq("status", "published")
    .eq("category_id", categoryId)
    .neq("id", postId)
    .order("published_at", { ascending: false })
    .limit(limit);
  return attachRelations((data ?? []) as Post[]);
}