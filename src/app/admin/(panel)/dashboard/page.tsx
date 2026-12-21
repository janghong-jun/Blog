"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AdminGuard } from "@/components/admin/AdminGuard";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { formatDateTime } from "@/lib/utils/slug";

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
    pending: 0,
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
        pending: (comments.data ?? []).filter((c) => c.status === "pending").length,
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
    <div>
      <h1>대시보드</h1>
      <ul>
        <li>전체 글 {stats.posts}</li>
        <li>공개 {stats.published}</li>
        <li>임시 저장 {stats.drafts}</li>
        <li>댓글 {stats.comments}</li>
        <li>승인 대기 {stats.pending}</li>
      </ul>
      <h2>최근 글</h2>
      <ul>
        {recentPosts.map((p) => (
          <li key={p.id}>
            <Link href={`/admin/posts/edit/?id=${p.id}`}>{p.title}</Link> ·{" "}
            {formatDateTime(p.updated_at)}
          </li>
        ))}
      </ul>
      <h2>최근 댓글</h2>
      <ul>
        {recentComments.map((c) => (
          <li key={c.id}>
            {c.nickname}: {c.content.slice(0, 40)}… · {formatDateTime(c.created_at)}
          </li>
        ))}
      </ul>
    </div>
  );
}
