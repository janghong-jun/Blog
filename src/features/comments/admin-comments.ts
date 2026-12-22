import { buildCommentTree, type CommentNode } from "@/features/comments/comment-client-utils";
import type { CommentStatus } from "@/types/database";

export interface AdminCommentRow {
  id: string;
  post_id: string;
  parent_id: string | null;
  nickname: string;
  content: string;
  status: CommentStatus;
  is_admin: boolean;
  is_private: boolean;
  created_at: string;
}

export interface PostCommentSummary {
  postId: string;
  total: number;
  approved: number;
  hidden: number;
  deleted: number;
  latestAt: string;
}

export function summarizeCommentsByPost(rows: AdminCommentRow[]): PostCommentSummary[] {
  const map = new Map<string, PostCommentSummary>();
  for (const row of rows) {
    let summary = map.get(row.post_id);
    if (!summary) {
      summary = {
        postId: row.post_id,
        total: 0,
        approved: 0,
        hidden: 0,
        deleted: 0,
        latestAt: row.created_at,
      };
      map.set(row.post_id, summary);
    }
    summary.total += 1;
    if (row.status === "approved") summary.approved += 1;
    else if (row.status === "hidden") summary.hidden += 1;
    else if (row.status === "deleted") summary.deleted += 1;
    if (row.created_at > summary.latestAt) summary.latestAt = row.created_at;
  }
  return [...map.values()].sort((a, b) => b.latestAt.localeCompare(a.latestAt));
}

export interface FlatAdminComment {
  comment: AdminCommentRow;
  depth: number;
}

export function flattenCommentsThread(comments: AdminCommentRow[]): FlatAdminComment[] {
  const sorted = [...comments].sort((a, b) => a.created_at.localeCompare(b.created_at));
  const tree = buildCommentTree(
    sorted.map((c) => ({
      id: c.id,
      post_id: c.post_id,
      parent_id: c.parent_id,
      nickname: c.nickname,
      content: c.content,
      is_admin: c.is_admin,
      status: c.status,
      created_at: c.created_at,
      updated_at: c.created_at,
    })),
  );
  const out: FlatAdminComment[] = [];
  function walk(nodes: CommentNode[], depth: number) {
    for (const node of nodes) {
      const row = comments.find((c) => c.id === node.id);
      if (row) out.push({ comment: row, depth });
      walk(node.children, depth + 1);
    }
  }
  walk(tree, 0);
  return out;
}