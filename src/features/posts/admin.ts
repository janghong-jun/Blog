import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import type { Json, Post, PostStatus } from "@/types/database";
import { slugify } from "@/lib/utils/slug";

export interface PostFormState {
  id?: string;
  title: string;
  slug: string;
  excerpt: string;
  content: Json;
  thumbnail_url: string;
  category_id: string;
  tagNames: string;
  status: PostStatus;
  published_at: string;
  updated_at?: string;
  is_featured: boolean;
}

export async function uploadMedia(file: File): Promise<{ url?: string; error?: string }> {
  const client = getSupabaseBrowserClient();
  if (!client) return { error: "Supabase 미연결" };
  if (!file.type.startsWith("image/")) return { error: "이미지 파일만 업로드할 수 있습니다." };
  if (file.size > 5 * 1024 * 1024) return { error: "5MB 이하만 허용됩니다." };

  const ext = file.name.split(".").pop() ?? "jpg";
  const path = `${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;

  const { error } = await client.storage.from("blog-media").upload(path, file, {
    cacheControl: "3600",
    upsert: false,
  });
  if (error) return { error: error.message };

  const { data } = client.storage.from("blog-media").getPublicUrl(path);
  return { url: data.publicUrl };
}

async function upsertTags(tagNames: string): Promise<string[]> {
  const client = getSupabaseBrowserClient();
  if (!client) return [];
  const names = tagNames
    .split(",")
    .map((t) => t.trim())
    .filter(Boolean);
  const ids: string[] = [];
  for (const name of names) {
    const slug = slugify(name) || name;
    const { data: existing } = await client.from("tags").select("id").eq("slug", slug).maybeSingle();
    if (existing) {
      ids.push(existing.id);
      continue;
    }
    const { data: created, error } = await client
      .from("tags")
      .insert({ name, slug })
      .select("id")
      .single();
    if (!error && created) ids.push(created.id);
  }
  return ids;
}

export async function savePost(
  form: PostFormState,
): Promise<{ ok: boolean; id?: string; updated_at?: string; error?: string }> {
  const client = getSupabaseBrowserClient();
  if (!client) return { ok: false, error: "Supabase 미연결" };
  const db = client;

  const basePayload = {
    title: form.title.trim(),
    slug: form.slug.trim() || slugify(form.title),
    excerpt: form.excerpt.trim() || null,
    content: form.content,
    thumbnail_url: form.thumbnail_url.trim() || null,
    category_id: form.category_id || null,
    status: form.status,
    published_at:
      form.status === "published"
        ? form.published_at || new Date().toISOString()
        : form.published_at || null,
  };
  const payloadWithFeatured = { ...basePayload, is_featured: form.is_featured };

  let postId: string | undefined = form.id;
  let updatedAt: string | undefined;

  async function write(row: typeof basePayload | typeof payloadWithFeatured) {
    if (postId) {
      let query = db.from("posts").update(row).eq("id", postId);
      if (form.updated_at) query = query.eq("updated_at", form.updated_at);
      return query.select("id, updated_at").maybeSingle();
    }
    return db.from("posts").insert(row).select("id, updated_at").single();
  }

  let result = await write(payloadWithFeatured);
  if (result.error?.message.includes("is_featured")) {
    result = await write(basePayload);
  }
  const { data, error } = result;
  if (error) return { ok: false, error: error.message };
  if (!data) {
    return {
      ok: false,
      error: "다른 저장과 충돌했습니다. 페이지를 새로고침한 뒤 다시 저장하세요.",
    };
  }
  postId = data.id;
  updatedAt = data.updated_at;

  const tagIds = await upsertTags(form.tagNames);
  if (!postId) return { ok: false, error: "post id missing" };

  await client.from("post_tags").delete().eq("post_id", postId);
  if (tagIds.length) {
    await client
      .from("post_tags")
      .insert(tagIds.map((tag_id) => ({ post_id: postId, tag_id })));
  }

  return { ok: true, id: postId, updated_at: updatedAt };
}

export async function deletePost(id: string): Promise<{ ok: boolean; error?: string }> {
  const client = getSupabaseBrowserClient();
  if (!client) return { ok: false, error: "Supabase 미연결" };
  const { error } = await client.from("posts").delete().eq("id", id);
  if (error) return { ok: false, error: error.message };
  return { ok: true };
}

export async function fetchAdminPosts(): Promise<Post[]> {
  const client = getSupabaseBrowserClient();
  if (!client) return [];
  const { data } = await client
    .from("posts")
    .select("*")
    .order("updated_at", { ascending: false });
  return (data ?? []) as Post[];
}