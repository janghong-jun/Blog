import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { htmlToContentJson, stripHtml } from "@/lib/content/html";
import type { Post, PostStatus } from "@/types/database";
import { slugify } from "@/lib/utils/slug";

export interface PostFormState {
  id?: string;
  title: string;
  slug: string;
  excerpt: string;
  htmlBody: string;
  thumbnail_url: string;
  category_id: string;
  status: PostStatus;
  published_at: string;
  updated_at?: string;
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

export async function savePost(
  form: PostFormState,
): Promise<{ ok: boolean; id?: string; updated_at?: string; error?: string }> {
  const client = getSupabaseBrowserClient();
  if (!client) return { ok: false, error: "Supabase 미연결" };
  const db = client;

  const title = form.title.trim();
  if (!title) return { ok: false, error: "제목을 입력해 주세요." };

  const slug = form.slug.trim() || slugify(title);
  if (!slug) return { ok: false, error: "slug를 입력할 수 없습니다." };

  const excerpt =
    form.excerpt.trim() || stripHtml(form.htmlBody).slice(0, 280) || null;

  const basePayload = {
    title,
    slug,
    excerpt,
    content: htmlToContentJson(form.htmlBody),
    thumbnail_url: form.thumbnail_url.trim() || null,
    category_id: form.category_id || null,
    status: form.status,
    published_at:
      form.status === "published"
        ? form.published_at || new Date().toISOString()
        : form.published_at || null,
  };

  const postId: string | undefined = form.id;

  if (postId) {
    let query = db.from("posts").update(basePayload).eq("id", postId);
    if (form.updated_at) query = query.eq("updated_at", form.updated_at);
    const { data, error } = await query.select("id, updated_at").maybeSingle();
    if (error) return { ok: false, error: error.message };
    if (!data) {
      return {
        ok: false,
        error: "다른 탭에서 수정된 것 같습니다. 새로고침 후 다시 저장해 주세요.",
      };
    }
    return { ok: true, id: data.id, updated_at: data.updated_at };
  }

  const { data, error } = await db
    .from("posts")
    .insert(basePayload)
    .select("id, updated_at")
    .single();
  if (error) return { ok: false, error: error.message };
  return { ok: true, id: data.id, updated_at: data.updated_at };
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