"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { AdminGuard } from "@/components/admin/AdminGuard";
import admin from "@/components/admin/admin.module.scss";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { type AdminCommentRow, summarizeCommentsByPost } from "@/features/comments/admin-comments";
import { EmptyState } from "@/components/ui/EmptyState";
import { formatDateTime } from "@/lib/utils/slug";

interface PostRef {
  id: string;
  title: string;
  slug: string;
}

export default function AdminCommentsPage() {
  return (
    <AdminGuard>
      <CommentsIndex />
    </AdminGuard>
  );
}

function CommentsIndex() {
  const [rows, setRows] = useState<AdminCommentRow[]>([]);
  const [postsById, setPostsById] = useState<Record<string, PostRef>>({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const client = getSupabaseBrowserClient();
    if (!client) {
      setLoading(false);
      return;
    }
    void (async () => {
      const [commentsRes, postsRes] = await Promise.all([
        client
          .from("comments")
          .select("id, post_id, parent_id, nickname, content, status, is_admin, is_private, created_at"),
        client.from("posts").select("id, title, slug"),
      ]);
      setRows((commentsRes.data ?? []) as AdminCommentRow[]);
      const map: Record<string, PostRef> = {};
      for (const post of postsRes.data ?? []) {
        map[post.id] = post as PostRef;
      }
      setPostsById(map);
      setLoading(false);
    })();
  }, []);

  const summaries = useMemo(() => summarizeCommentsByPost(rows), [rows]);

  return (
    <div className={admin.page}>
      <header className={admin.pageHeader}>
        <div>
          <h1 className={admin.pageTitle}>댓글</h1>
          <p className={admin.lead}>글별로 댓글 수를 확인하고, 상세 화면에서 스레드·상태를 관리합니다.</p>
        </div>
      </header>

      <div className={admin.tableWrap}>
        <table className={admin.table}>
          <thead>
            <tr>
              <th>글</th>
              <th>전체</th>
              <th>공개</th>
              <th>숨김</th>
              <th>삭제됨</th>
              <th>최근 댓글</th>
              <th aria-label="작업" />
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={7} className={admin.tableLoading}>
                  불러오는 중…
                </td>
              </tr>
            ) : summaries.length === 0 ? (
              <tr>
                <td colSpan={7} className={admin.tableEmpty}>
                  <EmptyState message="댓글이 없습니다." icon="comment" />
                </td>
              </tr>
            ) : (
              summaries.map((summary) => {
                const post = postsById[summary.postId];
                const title = post?.title ?? "알 수 없는 글";
                return (
                  <tr key={summary.postId}>
                    <td>
                      {post ? (
                        <Link href={`/admin/posts/edit/?id=${post.id}`}>{title}</Link>
                      ) : (
                        <span>{title}</span>
                      )}
                    </td>
                    <td>{summary.total}</td>
                    <td>{summary.approved}</td>
                    <td>{summary.hidden}</td>
                    <td>{summary.deleted}</td>
                    <td className={admin.meta}>{formatDateTime(summary.latestAt)}</td>
                    <td>
                      <Link
                        href={`/admin/comments/detail/?postId=${encodeURIComponent(summary.postId)}`}
                        className={admin.btn}
                      >
                        관리
                      </Link>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}