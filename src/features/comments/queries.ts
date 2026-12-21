import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { isUuid } from "@/lib/utils/uuid";
import type { CommentPublic } from "@/types/database";

function formatSupabaseError(error: {
  message: string;
  details?: string | null;
  hint?: string | null;
  code?: string | null;
}): string {
  // hint/details에 컬럼명(is_private 등)이 들어가 UI가 SQL 안내로 오인하는 경우가 있어 message만 표시
  if (error.message) return error.message;
  return error.details ?? "요청을 처리하지 못했습니다.";
}

export async function resolvePublishedPostId(postSlug: string): Promise<string | null> {
  const client = getSupabaseBrowserClient();
  if (!client || !postSlug.trim()) return null;
  const { data, error } = await client
    .from("posts")
    .select("id")
    .eq("slug", postSlug.trim())
    .eq("status", "published")
    .maybeSingle();
  if (error) {
    console.error("resolvePublishedPostId", error);
    return null;
  }
  return data?.id ?? null;
}

export async function fetchApprovedComments(postId: string): Promise<CommentPublic[]> {
  const client = getSupabaseBrowserClient();
  if (!client) return [];
  const { data, error } = await client
    .from("comments_public")
    .select("*")
    .eq("post_id", postId)
    .order("created_at", { ascending: true });
  if (error) {
    console.error(error);
    return [];
  }
  return (data ?? []) as CommentPublic[];
}

export async function createGuestComment(input: {
  postId: string;
  postSlug: string;
  parentId: string | null;
  nickname: string;
  password: string;
  content: string;
  isPrivate?: boolean;
}): Promise<{ ok: true; id: string } | { ok: false; message: string }> {
  const client = getSupabaseBrowserClient();
  if (!client) {
    return { ok: false, message: "Supabase가 연결되지 않았습니다." };
  }
  const resolvedId = (await resolvePublishedPostId(input.postSlug)) ?? input.postId;
  if (!isUuid(resolvedId)) {
    return { ok: false, message: "글 정보가 올바르지 않습니다. 페이지를 새로고침해 주세요." };
  }
  const payload: Record<string, string | boolean> = {
    p_post_id: resolvedId,
    p_post_slug: input.postSlug.trim(),
    p_nickname: input.nickname,
    p_password: input.password,
    p_content: input.content,
  };
  if (input.isPrivate) payload.p_is_private = true;
  if (input.parentId && isUuid(input.parentId)) {
    payload.p_parent_id = input.parentId;
  }
  const { data, error } = await client.rpc("create_guest_comment", payload);
  if (error) {
    console.error("create_guest_comment", error);
    return { ok: false, message: formatSupabaseError(error) };
  }
  return { ok: true, id: data as string };
}

export async function updateGuestComment(
  commentId: string,
  password: string,
  content: string,
): Promise<{ ok: boolean; message?: string }> {
  const client = getSupabaseBrowserClient();
  if (!client) return { ok: false, message: "Supabase가 연결되지 않았습니다." };
  const { data, error } = await client.rpc("update_guest_comment", {
    p_comment_id: commentId,
    p_password: password,
    p_content: content,
  });
  if (error) return { ok: false, message: error.message };
  return { ok: Boolean(data) };
}

export async function deleteGuestComment(
  commentId: string,
  password: string,
): Promise<{ ok: boolean; message?: string }> {
  const client = getSupabaseBrowserClient();
  if (!client) return { ok: false, message: "Supabase가 연결되지 않았습니다." };
  const { data, error } = await client.rpc("delete_guest_comment", {
    p_comment_id: commentId,
    p_password: password,
  });
  if (error) return { ok: false, message: error.message };
  return { ok: Boolean(data) };
}

export async function reportComment(
  commentId: string,
  reason: string,
): Promise<{ ok: boolean; message?: string }> {
  const client = getSupabaseBrowserClient();
  if (!client) return { ok: false, message: "Supabase가 연결되지 않았습니다." };
  const { error } = await client.rpc("report_comment", {
    p_comment_id: commentId,
    p_reason: reason.slice(0, 500),
  });
  if (error) return { ok: false, message: error.message };
  return { ok: true };
}