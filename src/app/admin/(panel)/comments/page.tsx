"use client";

import { useEffect, useState } from "react";
import { AdminGuard } from "@/components/admin/AdminGuard";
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
  const [rows, setRows] = useState<AdminComment[]>([]);
  const [reports, setReports] = useState<ReportRow[]>([]);
  const [filter, setFilter] = useState<CommentStatus | "all">("pending");
  const [reply, setReply] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);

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
    if (updateError) setError(updateError.message);
    else await load();
  }

  async function sendReply(row: AdminComment) {
    const client = getSupabaseBrowserClient();
    const content = reply[row.id]?.trim();
    if (!client || !content) return;
    const { error: rpcError } = await client.rpc("create_admin_comment", {
      p_post_id: row.post_id,
      p_parent_id: row.id,
      p_content: content,
    });
    if (rpcError) setError(rpcError.message);
    else {
      setReply((current) => ({ ...current, [row.id]: "" }));
      await load();
    }
  }

  const visible = rows.filter((row) => filter === "all" || row.status === filter);

  return (
    <div>
      <h1>댓글 관리</h1>
      {error ? <p role="alert">{error}</p> : null}
      <label>
        상태{" "}
        <select value={filter} onChange={(event) => setFilter(event.target.value as CommentStatus | "all")}>
          <option value="pending">승인 대기</option>
          <option value="approved">공개</option>
          <option value="hidden">숨김</option>
          <option value="rejected">반려</option>
          <option value="deleted">삭제</option>
          <option value="all">전체</option>
        </select>
      </label>
      <h2>신고</h2>
      {reports.length === 0 ? <p>접수된 신고가 없습니다.</p> : null}
      <ul>
        {reports.map((report) => (
          <li key={report.id}>
            {formatDateTime(report.created_at)} · {report.reason}
          </li>
        ))}
      </ul>
      <ul style={{ listStyle: "none", padding: 0 }}>
        {visible.map((row) => (
          <li key={row.id} style={{ borderBottom: "1px solid var(--border)", padding: "1rem 0" }}>
            <strong>{row.nickname}</strong>
            {row.is_admin ? " · 관리자" : ""}
            {row.is_private ? " · 비공개" : ""} · {formatDateTime(row.created_at)} · {row.status}
            <p>{row.content}</p>
            <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
              <button type="button" onClick={() => void setStatus(row.id, "approved")}>
                승인
              </button>
              <button type="button" onClick={() => void setStatus(row.id, "rejected")}>
                반려
              </button>
              <button type="button" onClick={() => void setStatus(row.id, "hidden")}>
                숨김
              </button>
              <button type="button" onClick={() => void setStatus(row.id, "deleted")}>
                삭제
              </button>
            </div>
            <form
              onSubmit={(event) => {
                event.preventDefault();
                void sendReply(row);
              }}
              style={{ display: "flex", gap: "0.5rem", marginTop: "0.75rem" }}
            >
              <label style={{ flex: 1 }}>
                <span className="visually-hidden">관리자 답글</span>
                <input
                  value={reply[row.id] ?? ""}
                  onChange={(event) => setReply((current) => ({ ...current, [row.id]: event.target.value }))}
                  placeholder="관리자 답글"
                />
              </label>
              <button type="submit">답글</button>
            </form>
          </li>
        ))}
      </ul>
    </div>
  );
}
