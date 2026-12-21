import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import type { CommentPublic } from "@/types/database";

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
  const { data, error } = await client.rpc("create_guest_comment", {
    p_post_id: input.postId,
    p_parent_id: input.parentId,
    p_nickname: input.nickname,
    p_password: input.password,
    p_content: input.content,
    p_is_private: input.isPrivate ?? false,
  });
  if (error) {
    return { ok: false, message: error.message };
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