"use client";

import { useEffect, useState } from "react";
import { AdminGuard } from "@/components/admin/AdminGuard";
import { useToast } from "@/components/admin/Toast";
import admin from "@/components/admin/admin.module.scss";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import type { CommentStatus } from "@/types/database";
import { formatDateTime } from "@/lib/utils/slug";

interface AdminComment {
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

interface ReportRow {
  id: string;
  comment_id: string;
  reason: string;
  created_at: string;
}

export default function AdminCommentsPage() {
  return (
    <AdminGuard>
      <CommentsAdmin />
    </AdminGuard>
  );
}

function CommentsAdmin() {
  const { toast } = useToast();
  const [rows, setRows] = useState<AdminComment[]>([]);
  const [reports, setReports] = useState<ReportRow[]>([]);
  const [filter, setFilter] = useState<CommentStatus | "all">("all");
  const [reply, setReply] = useState<Record<string, string>>({});

  const load = async () => {
    const client = getSupabaseBrowserClient();
    if (!client) return;
    const [comments, reportRows] = await Promise.all([
      client
        .from("comments")
        .select("id, post_id, parent_id, nickname, content, status, is_admin, is_private, created_at")
        .order("created_at", { ascending: false }),
      client.from("comment_reports").select("id, comment_id, reason, created_at").order("created_at", { ascending: false }),
    ]);
    setRows((comments.data ?? []) as AdminComment[]);
    setReports((reportRows.data ?? []) as ReportRow[]);
  };

  useEffect(() => {
    void load();
  }, []);

  async function setStatus(id: string, status: CommentStatus) {
    const client = getSupabaseBrowserClient();
    if (!client) return;
    const { error: updateError } = await client.from("comments").update({ status }).eq("id", id);
    if (updateError) toast(updateError.message, "error");
    else {
      toast(status === "approved" ? "댓글을 승인했습니다." : "상태를 변경했습니다.", "success");
      await load();
    }
  }

  async function sendReply(row: AdminComment) {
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

  const visible = rows.filter((row) => filter === "all" || row.status === filter);

  return (
    <div className={admin.page}>
      <header className={admin.pageHeader}>
        <div>
          <h1 className={admin.pageTitle}>댓글</h1>
          <p className={admin.lead}>방문자 댓글은 즉시 공개됩니다. 숨김·삭제는 관리자만 할 수 있습니다.</p>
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
            <option value="pending">승인 대기</option>
            <option value="approved">공개</option>
            <option value="hidden">숨김</option>
            <option value="rejected">반려</option>
            <option value="deleted">삭제</option>
            <option value="all">전체</option>
          </select>
        </label>
      </div>

      {reports.length > 0 ? (
        <div className={admin.card}>
          <h2 className={admin.pageTitle} style={{ fontSize: "1rem" }}>
            신고 {reports.length}건
          </h2>
          <ul className={admin.linkList}>
            {reports.map((report) => (
              <li key={report.id}>
                {formatDateTime(report.created_at)} · {report.reason}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <div className={admin.card}>
        {visible.length === 0 ? (
          <p className={admin.meta}>표시할 댓글이 없습니다.</p>
        ) : (
          <ul className={admin.linkList}>
            {visible.map((row) => (
              <li key={row.id}>
                <p style={{ margin: "0 0 var(--space-2)" }}>
                  <strong>{row.nickname}</strong>
                  {row.is_admin ? " · 관리자" : ""}
                  {row.is_private ? " · 비공개" : ""}
                  <span className={admin.meta}>
                    {" "}
                    · {formatDateTime(row.created_at)} · {row.status}
                  </span>
                </p>
                <p style={{ margin: "0 0 var(--space-3)" }}>{row.content}</p>
                <div className={admin.actions}>
                  {row.status !== "approved" ? (
                    <button
                      type="button"
                      className={admin.btn}
                      onClick={() => void setStatus(row.id, "approved")}
                    >
                      다시 공개
                    </button>
                  ) : null}
                  <button type="button" className={admin.btn} onClick={() => void setStatus(row.id, "hidden")}>
                    숨김
                  </button>
                  <button type="button" className={admin.btnDanger} onClick={() => void setStatus(row.id, "deleted")}>
                    삭제
                  </button>
                </div>
                <form
                  className={admin.toolbar}
                  style={{ marginTop: "var(--space-3)" }}
                  onSubmit={(event) => {
                    event.preventDefault();
                    void sendReply(row);
                  }}
                >
                  <label className={admin.field} style={{ flex: 1, minWidth: "12rem" }}>
                    관리자 답글
                    <input
                      className={admin.input}
                      value={reply[row.id] ?? ""}
                      onChange={(event) => setReply((current) => ({ ...current, [row.id]: event.target.value }))}
                      placeholder="답글 내용"
                    />
                  </label>
                  <button type="submit" className={admin.btn}>
                    답글
                  </button>
                </form>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}