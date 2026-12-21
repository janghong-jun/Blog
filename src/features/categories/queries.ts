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

export async function fetchCategoryBySlug(slug: string): Promise<Category | null> {
  const client = createSupabaseClient();
  if (!client) return null;
  const { data } = await client.from("categories").select("*").eq("slug", slug).maybeSingle();
  return data ? (data as Category) : null;
}