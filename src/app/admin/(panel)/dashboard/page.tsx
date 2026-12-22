"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AdminGuard } from "@/components/admin/AdminGuard";
import admin from "@/components/admin/admin.module.scss";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { formatDateTime } from "@/lib/utils/slug";
import { EmptyState } from "@/components/ui/EmptyState";

export default function AdminDashboardPage() {
  return (
    <AdminGuard>
      <Dashboard />
    </AdminGuard>
  );
}

function Dashboard() {
  const [stats, setStats] = useState({
    posts: 0,
    published: 0,
    drafts: 0,
    comments: 0,
    hidden: 0,
  });
  const [recentPosts, setRecentPosts] = useState<
    { id: string; title: string; updated_at: string }[]
  >([]);
  const [recentComments, setRecentComments] = useState<
    { id: string; nickname: string; content: string; created_at: string }[]
  >([]);

  useEffect(() => {
    const client = getSupabaseBrowserClient();
    if (!client) return;
    (async () => {
      const [posts, comments] = await Promise.all([
        client.from("posts").select("id, title, status, updated_at"),
        client.from("comments").select("id, nickname, content, status, created_at"),
      ]);
      const postRows = posts.data ?? [];
      setStats({
        posts: postRows.length,
        published: postRows.filter((p) => p.status === "published").length,
        drafts: postRows.filter((p) => p.status === "draft").length,
        comments: (comments.data ?? []).length,
        hidden: (comments.data ?? []).filter((c) => c.status === "hidden").length,
      });
      setRecentPosts(
        [...postRows]
          .sort((a, b) => b.updated_at.localeCompare(a.updated_at))
          .slice(0, 5) as typeof recentPosts,
      );
      setRecentComments(
        [...(comments.data ?? [])]
          .sort((a, b) => b.created_at.localeCompare(a.created_at))
          .slice(0, 5),
      );
    })();
  }, []);

  return (
    <div className={admin.page}>
      <header className={admin.pageHeader}>
        <div>
          <h1 className={admin.pageTitle}>대시보드</h1>
          <p className={admin.lead}>블로그 현황을 한눈에 봅니다.</p>
        </div>
        <Link href="/admin/posts/new/" className={admin.btnPrimary}>
          새 글 쓰기
        </Link>
      </header>

      <section className={`${admin.card} ${admin.cardGrid}`}>
        <div>
          <p className={admin.stat}>{stats.posts}</p>
          <p className={admin.statLabel}>전체 글</p>
        </div>
        <div>
          <p className={admin.stat}>{stats.published}</p>
          <p className={admin.statLabel}>게시</p>
        </div>
        <div>
          <p className={admin.stat}>{stats.drafts}</p>
          <p className={admin.statLabel}>미게시</p>
        </div>
        <div>
          <p className={admin.stat}>{stats.hidden}</p>
          <p className={admin.statLabel}>숨긴 댓글</p>
        </div>
      </section>

      <div className={admin.card}>
        <h2 className={admin.pageTitle} style={{ fontSize: "1.8rem" }}>
          최근 글
        </h2>
        {recentPosts.length === 0 ? (
          <EmptyState message="아직 글이 없습니다." icon="file" compact />
        ) : (
          <ul className={admin.linkList}>
            {recentPosts.map((p) => (
              <li key={p.id}>
                <Link href={`/admin/posts/edit/?id=${p.id}`}>{p.title}</Link>
                <span className={admin.meta}>{formatDateTime(p.updated_at)}</span>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className={admin.card}>
        <h2 className={admin.pageTitle} style={{ fontSize: "1.8rem" }}>
          최근 댓글
        </h2>
        {recentComments.length === 0 ? (
          <EmptyState message="댓글이 없습니다." icon="comment" compact />
        ) : (
          <ul className={admin.linkList}>
            {recentComments.map((c) => (
              <li key={c.id}>
                <span>
                  <strong>{c.nickname}</strong>: {c.content.slice(0, 48)}
                  {c.content.length > 48 ? "…" : ""}
                </span>
                <span className={admin.meta}>{formatDateTime(c.created_at)}</span>
              </li>
            ))}
          </ul>
        )}
        {stats.hidden > 0 ? (
          <p style={{ marginTop: "var(--space-4)" }}>
            <Link href="/admin/comments/">숨긴 댓글 {stats.hidden}건 보기 →</Link>
          </p>
        ) : null}
      </div>
    </div>
  );
}