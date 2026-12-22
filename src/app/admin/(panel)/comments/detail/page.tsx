"use client";

import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { AdminGuard } from "@/components/admin/AdminGuard";
import { useToast } from "@/components/admin/Toast";
import admin from "@/components/admin/admin.module.scss";
import styles from "./page.module.scss";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { postViewHref } from "@/lib/paths";
import {
  type AdminCommentRow,
  flattenCommentsThread,
} from "@/features/comments/admin-comments";
import type { CommentStatus } from "@/types/database";
import { commentAuthorLabel, commentStatusLabel } from "@/lib/utils/comment-display";
import { EmptyState } from "@/components/ui/EmptyState";
import { formatDateTime } from "@/lib/utils/slug";

function CommentsDetailInner() {
  const params = useSearchParams();
  const postId = params.get("postId") ?? "";
  const { toast } = useToast();
  const [postTitle, setPostTitle] = useState<string | null>(null);
  const [postSlug, setPostSlug] = useState<string | null>(null);
  const [rows, setRows] = useState<AdminCommentRow[]>([]);
  const [filter, setFilter] = useState<CommentStatus | "all">("all");
  const [reply, setReply] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!postId) {
      setLoading(false);
      return;
    }
    const client = getSupabaseBrowserClient();
    if (!client) {
      setLoading(false);
      return;
    }
    setLoading(true);
    const [postRes, commentsRes] = await Promise.all([
      client.from("posts").select("id, title, slug").eq("id", postId).maybeSingle(),
      client
        .from("comments")
        .select("id, post_id, parent_id, nickname, content, status, is_admin, is_private, created_at")
        .eq("post_id", postId)
        .order("created_at", { ascending: true }),
    ]);
    if (postRes.data) {
      setPostTitle(postRes.data.title);
      setPostSlug(postRes.data.slug);
    } else {
      setPostTitle(null);
      setPostSlug(null);
    }
    setRows((commentsRes.data ?? []) as AdminCommentRow[]);
    setLoading(false);
  }, [postId]);

  useEffect(() => {
    void load();
  }, [load]);

  async function setStatus(id: string, status: CommentStatus) {
    const client = getSupabaseBrowserClient();
    if (!client) return;
    const { error: updateError } = await client.from("comments").update({ status }).eq("id", id);
    if (updateError) toast(updateError.message, "error");
    else {
      const msg =
        status === "approved"
          ? "댓글을 공개했습니다."
          : status === "hidden"
            ? "댓글을 숨겼습니다."
            : status === "deleted"
              ? "댓글을 삭제 처리했습니다."
              : `상태를 「${commentStatusLabel(status)}」(으)로 변경했습니다.`;
      toast(msg, "success");
      await load();
    }
  }

  async function sendReply(row: AdminCommentRow) {
    const client = getSupabaseBrowserClient();
    const content = reply[row.id]?.trim();
    if (!client || !content) {
      toast("답글 내용을 입력해 주세요.", "error");
      return;
    }
    const { error: rpcError } = await client.rpc("create_admin_comment", {
      p_post_id: row.post_id,
      p_parent_id: row.id,
      p_content: content,
    });
    if (rpcError) toast(rpcError.message, "error");
    else {
      toast("답글을 등록했습니다.", "success");
      setReply((current) => ({ ...current, [row.id]: "" }));
      await load();
    }
  }

  const filtered = useMemo(
    () => rows.filter((row) => filter === "all" || row.status === filter),
    [rows, filter],
  );

  const threaded = useMemo(() => flattenCommentsThread(filtered), [filtered]);

  if (!postId) {
    return (
      <div className={admin.page}>
        <p className={admin.alert}>글 ID가 없습니다.</p>
        <Link href="/admin/comments/" className={admin.btn}>
          목록으로
        </Link>
      </div>
    );
  }

  const title = postTitle ?? "알 수 없는 글";

  return (
    <div className={admin.page}>
      <header className={admin.pageHeader}>
        <div>
          <p className={admin.meta} style={{ margin: 0 }}>
            <Link href="/admin/comments/">댓글 목록</Link>
          </p>
          <h1 className={admin.pageTitle}>{title}</h1>
          <p className={admin.lead}>
            {postSlug ? (
              <>
                <Link href={postViewHref(postSlug)} target="_blank" rel="noopener noreferrer">
                  공개 글 보기
                </Link>
                {" · "}
              </>
            ) : null}
            <Link href={`/admin/posts/edit/?id=${postId}`}>글 편집</Link>
          </p>
        </div>
      </header>

      <div className={admin.toolbar}>
        <label className={admin.field}>
          상태
          <select
            className={admin.select}
            value={filter}
            onChange={(event) => setFilter(event.target.value as CommentStatus | "all")}
          >
            <option value="all">전체</option>
            <option value="approved">공개</option>
            <option value="hidden">숨김</option>
            <option value="deleted">삭제됨</option>
          </select>
        </label>
      </div>

      {loading ? (
        <p className={styles.empty}>불러오는 중…</p>
      ) : threaded.length === 0 ? (
        <EmptyState message="표시할 댓글이 없습니다." icon="comment" />
      ) : (
        <ul className={styles.list}>
          {threaded.map(({ comment: row, depth }) => (
            <li
              key={row.id}
              className={styles.item}
              style={depth > 0 ? { paddingLeft: `${2 + depth * 2}rem` } : undefined}
            >
              <div className={styles.head}>
                <span className={styles.author}>{commentAuthorLabel(row)}</span>
                {row.parent_id ? <span className={admin.meta}>답글</span> : null}
                {row.is_private ? <span className={admin.meta}>비공개</span> : null}
                <span className={admin.badge}>{commentStatusLabel(row.status)}</span>
                <time className={styles.date} dateTime={row.created_at}>
                  {formatDateTime(row.created_at)}
                </time>
              </div>
              <p className={styles.content}>{row.content}</p>
              <div className={styles.actions}>
                {row.status === "deleted" ? (
                  <button
                    type="button"
                    className={admin.btn}
                    onClick={() => void setStatus(row.id, "approved")}
                  >
                    공개
                  </button>
                ) : (
                  <>
                    {row.status !== "approved" ? (
                      <button
                        type="button"
                        className={admin.btn}
                        onClick={() => void setStatus(row.id, "approved")}
                      >
                        공개
                      </button>
                    ) : null}
                    {row.status !== "hidden" ? (
                      <button
                        type="button"
                        className={admin.btn}
                        onClick={() => void setStatus(row.id, "hidden")}
                      >
                        숨김
                      </button>
                    ) : null}
                    <button
                      type="button"
                      className={admin.btnDanger}
                      onClick={() => void setStatus(row.id, "deleted")}
                    >
                      삭제
                    </button>
                  </>
                )}
              </div>
              <form
                className={styles.replyForm}
                onSubmit={(event) => {
                  event.preventDefault();
                  void sendReply(row);
                }}
              >
                <input
                  className={`${admin.input} ${styles.replyInput}`}
                  value={reply[row.id] ?? ""}
                  onChange={(event) =>
                    setReply((current) => ({ ...current, [row.id]: event.target.value }))
                  }
                  placeholder="관리자 답글"
                  aria-label={`${commentAuthorLabel(row)} 댓글에 관리자 답글`}
                />
                <button type="submit" className={admin.btn}>
                  답글 등록
                </button>
              </form>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default function AdminCommentsDetailPage() {
  return (
    <AdminGuard>
      <Suspense fallback={<p className={admin.meta}>불러오는 중…</p>}>
        <CommentsDetailInner />
      </Suspense>
    </AdminGuard>
  );
}