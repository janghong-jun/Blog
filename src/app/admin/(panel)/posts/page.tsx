"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AdminGuard } from "@/components/admin/AdminGuard";
import { deletePost, fetchAdminPosts } from "@/features/posts/admin";
import type { Post } from "@/types/database";
import { formatDateTime } from "@/lib/utils/slug";

export default function AdminPostsPage() {
  return (
    <AdminGuard>
      <PostsList />
    </AdminGuard>
  );
}

function PostsList() {
  const [posts, setPosts] = useState<Post[]>([]);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<"all" | Post["status"]>("all");

  const reload = () => fetchAdminPosts().then(setPosts);
  useEffect(() => {
    void reload();
  }, []);

  const visible = posts.filter((post) => {
    const matchesStatus = status === "all" || post.status === status;
    const matchesQuery = post.title.toLowerCase().includes(query.trim().toLowerCase());
    return matchesStatus && matchesQuery;
  });

  return (
    <div>
      <header style={{ display: "flex", justifyContent: "space-between", gap: "1rem", flexWrap: "wrap" }}>
        <h1>글 관리</h1>
        <Link href="/admin/posts/new/">새 글</Link>
      </header>
      <div style={{ display: "flex", gap: "0.75rem", margin: "1rem 0" }}>
        <label>
          검색
          <input value={query} onChange={(event) => setQuery(event.target.value)} />
        </label>
        <label>
          상태
          <select value={status} onChange={(event) => setStatus(event.target.value as typeof status)}>
            <option value="all">전체</option>
            <option value="published">공개</option>
            <option value="draft">임시 저장</option>
            <option value="private">비공개</option>
          </select>
        </label>
      </div>
      <table style={{ width: "100%", borderCollapse: "collapse" }}>
        <thead>
          <tr>
            <th align="left">제목</th>
            <th>상태</th>
            <th>수정</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {visible.map((post) => (
            <tr key={post.id} style={{ borderTop: "1px solid var(--border)" }}>
              <td>
                <Link href={`/admin/posts/edit/?id=${post.id}`}>{post.title}</Link>
              </td>
              <td align="center">{post.status}</td>
              <td align="center">{formatDateTime(post.updated_at)}</td>
              <td>
                <button
                  type="button"
                  onClick={() => {
                    if (window.confirm("삭제할까요?")) {
                      void deletePost(post.id).then(reload);
                    }
                  }}
                >
                  삭제
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}