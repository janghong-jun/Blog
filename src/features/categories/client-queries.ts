import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import type { CategoryWithCount } from "@/features/categories/queries";
import type { Category } from "@/types/database";

export async function fetchCategoriesWithCountsClient(): Promise<
  CategoryWithCount[]
> {
  const client = getSupabaseBrowserClient();
  if (!client) return [];

  const [{ data: categories, error }, { data: posts, error: postsError }] =
    await Promise.all([
      client.from("categories").select("*").order("sort_order", { ascending: true }),
      client.from("posts").select("category_id").eq("status", "published"),
    ]);

  if (error) {
    console.error("fetchCategoriesWithCountsClient", error.message);
    return [];
  }
  if (postsError) {
    console.error("fetchCategoriesWithCountsClient posts", postsError.message);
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
