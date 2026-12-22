import { createSupabaseClient } from "@/lib/supabase/client";
import type { Category } from "@/types/database";

export async function fetchCategories(): Promise<Category[]> {
  const client = createSupabaseClient();
  if (!client) return [];
  const { data, error } = await client
    .from("categories")
    .select("*")
    .order("sort_order", { ascending: true });
  if (error) {
    console.error("fetchCategories", error.message);
    return [];
  }
  return (data ?? []) as Category[];
}

export interface CategoryWithCount extends Category {
  postCount: number;
}

export async function fetchCategoriesWithCounts(): Promise<CategoryWithCount[]> {
  const client = createSupabaseClient();
  if (!client) return [];

  const [{ data: categories, error }, { data: posts, error: postsError }] = await Promise.all([
    client.from("categories").select("*").order("sort_order", { ascending: true }),
    client.from("posts").select("category_id").eq("status", "published"),
  ]);

  if (error) {
    console.error("fetchCategoriesWithCounts", error.message);
    return [];
  }
  if (postsError) {
    console.error("fetchCategoriesWithCounts posts", postsError.message);
  }

  const counts = new Map<string, number>();
  for (const post of posts ?? []) {
    if (!post.category_id) continue;
    counts.set(post.category_id, (counts.get(post.category_id) ?? 0) + 1);
  }

  return ((categories ?? []) as Category[]).map((cat) => ({
    ...cat,
    postCount: counts.get(cat.id) ?? 0,
  }));
}

export async function fetchCategoryBySlug(slug: string): Promise<Category | null> {
  const client = createSupabaseClient();
  if (!client) return null;
  const { data } = await client.from("categories").select("*").eq("slug", slug).maybeSingle();
  return data ? (data as Category) : null;
}