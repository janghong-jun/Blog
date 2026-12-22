import type { CommentPublic } from "@/types/database";

export interface CommentNode extends CommentPublic {
  children: CommentNode[];
}

export const MAX_REPLY_DEPTH = 2;
export const RATE_KEY = "blog-comment-last";
export function buildCommentTree(comments: CommentPublic[]): CommentNode[] {
  const map = new Map<string, CommentNode>();
  const roots: CommentNode[] = [];
  for (const c of comments) {
    map.set(c.id, { ...c, children: [] });
  }
  for (const c of comments) {
    const node = map.get(c.id)!;
    if (c.parent_id && map.has(c.parent_id)) {
      map.get(c.parent_id)!.children.push(node);
    } else {
      roots.push(node);
    }
  }
  return roots;
}

export function commentErrorMessage(message: string): string {
  if (message.includes("rate limited")) {
    return "댓글을 너무 자주 작성했습니다. 잠시 후 다시 시도해 주세요.";
  }
  if (message.includes("nickname already exists")) {
    return "이미 사용 중인 닉네임입니다. 다른 닉네임을 사용해 주세요.";
  }
  if (message.includes("invalid nickname")) {
    return "닉네임은 2자 이상 30자 이하로 입력해 주세요.";
  }
  if (message.includes("invalid password")) return "비밀번호는 4자 이상이어야 합니다.";
  if (message.includes("invalid parent")) return "답글을 달 수 없는 댓글입니다.";
  if (message.includes("post not published")) {
    return "게시된 글에만 댓글을 달 수 있습니다. 관리자에서 글 상태를「게시」로 저장해 주세요.";
  }
  if (message.includes("post not found")) {
    return "글이 DB에서 찾아지지 않습니다. 페이지를 새로고침하거나 같은 Supabase 프로젝트(.env)를 쓰는지 확인해 주세요.";
  }
  return message;
}

export function canSubmitCommentNow(): boolean {
  if (typeof sessionStorage === "undefined") return true;
  const raw = sessionStorage.getItem(RATE_KEY);
  if (!raw) return true;
  const last = Number(raw);
  return Date.now() - last > 30_000;
}

export function markCommentSubmitted(): void {
  try {
    sessionStorage.setItem(RATE_KEY, String(Date.now()));
  } catch {
    /* ignore */
  }
}

export function credentialsReady(nickname: string, password: string): boolean {
  return nickname.trim().length >= 2 && password.length >= 4;
}