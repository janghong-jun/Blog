import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import type { SupabaseClient } from "@supabase/supabase-js";
import { isUuid } from "@/lib/utils/uuid";
import type { CommentPublic } from "@/types/database";

type RpcError = {
  message: string;
  details?: string | null;
  hint?: string | null;
  code?: string | null;
};

function formatSupabaseError(error: RpcError): string {
  if (error.message) return error.message;
  return error.details ?? "요청을 처리하지 못했습니다.";
}

function isRpcSignatureMismatch(error: RpcError): boolean {
  if (error.code === "PGRST202") return true;
  const text = `${error.message} ${error.details ?? ""} ${error.hint ?? ""}`.toLowerCase();
  return (
    text.includes("could not find the function") ||
    text.includes("function public.create_guest_comment") ||
    text.includes("best candidate")
  );
}

async function rpcCreateGuestComment(
  client: SupabaseClient,
  variants: Record<string, string | boolean | null>[],
): Promise<{ data: string | null; error: RpcError | null }> {
  let lastError: RpcError | null = null;
  for (const args of variants) {
    const { data, error } = await client.rpc("create_guest_comment", args);
    if (!error) return { data: data as string, error: null };
    lastError = error;
    if (!isRpcSignatureMismatch(error)) break;
  }
  return { data: null, error: lastError };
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

  const parentId = input.parentId && isUuid(input.parentId) ? input.parentId : null;
  const slug = input.postSlug.trim();
  const core = {
    p_post_id: resolvedId,
    p_parent_id: parentId,
    p_nickname: input.nickname,
    p_password: input.password,
    p_content: input.content,
  };

  const variants: Record<string, string | boolean | null>[] = [
    { ...core, p_post_slug: slug, ...(input.isPrivate ? { p_is_private: true } : {}) },
    { ...core, p_post_slug: slug },
    { ...core, ...(input.isPrivate ? { p_is_private: true } : {}) },
    { ...core },
  ];

  const { data, error } = await rpcCreateGuestComment(client, variants);
  if (error) {
    console.error("create_guest_comment", error);
    if (isRpcSignatureMismatch(error)) {
      return {
        ok: false,
        message:
          "댓글 서버 함수가 이 앱 버전과 맞지 않습니다. Supabase에서 fix_guest_comments_once.sql 실행 후, 대시보드에서 스키마가 갱신될 때까지 잠시 기다려 주세요.",
      };
    }
    return { ok: false, message: formatSupabaseError(error) };
  }
  return { ok: true, id: data! };
}

export async function createAdminComment(input: {
  postId: string;
  postSlug: string;
  parentId: string | null;
  content: string;
}): Promise<{ ok: true; id: string } | { ok: false; message: string }> {
  const client = getSupabaseBrowserClient();
  if (!client) {
    return { ok: false, message: "Supabase가 연결되지 않았습니다." };
  }
  const resolvedId = (await resolvePublishedPostId(input.postSlug)) ?? input.postId;
  if (!isUuid(resolvedId)) {
    return { ok: false, message: "글 정보가 올바르지 않습니다. 페이지를 새로고침해 주세요." };
  }
  const parentId = input.parentId && isUuid(input.parentId) ? input.parentId : null;
  const { data, error } = await client.rpc("create_admin_comment", {
    p_post_id: resolvedId,
    p_parent_id: parentId,
    p_content: input.content.trim(),
  });
  if (error) {
    console.error("create_admin_comment", error);
    if (error.message.includes("not admin")) {
      return { ok: false, message: "관리자 권한이 필요합니다. 다시 로그인해 주세요." };
    }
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
