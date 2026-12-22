"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AdminGuard } from "@/components/admin/AdminGuard";
import { useToast } from "@/components/admin/Toast";
import admin from "@/components/admin/admin.module.scss";
import { deletePost, fetchAdminPosts } from "@/features/posts/admin";
import type { Post } from "@/types/database";
import { postStatusLabel } from "@/lib/utils/post-status";
import { EmptyState } from "@/components/ui/EmptyState";
import { formatDateTime } from "@/lib/utils/slug";

export default function AdminPostsPage() {
  return (
    <AdminGuard>
      <PostsList />
    </AdminGuard>
  );
}

function statusClass(status: Post["status"]) {
  if (status === "published") return `${admin.badge} ${admin.badgePublished}`;
  if (status === "draft") return `${admin.badge} ${admin.badgeDraft}`;
  return admin.badge;
}

function PostsList() {
  const { toast } = useToast();
  const [posts, setPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<"all" | Post["status"]>("all");

  const reload = async () => {
    setLoading(true);
    const data = await fetchAdminPosts();
    setPosts(data);
    setLoading(false);
  };

  useEffect(() => {
    void reload();
  }, []);

  const visible = posts.filter((post) => {
    const matchesStatus = status === "all" || post.status === status;
    const matchesQuery = post.title.toLowerCase().includes(query.trim().toLowerCase());
    return matchesStatus && matchesQuery;
  });

  return (
    <div className={admin.page}>
      <header className={admin.pageHeader}>
        <div>
          <h1 className={admin.pageTitle}>글</h1>
          <p className={admin.lead}>HTML 본문으로 작성 · 등록·수정 시 알림 표시</p>
        </div>
        <Link href="/admin/posts/new/" className={admin.btnPrimary}>
          새 글
        </Link>
      </header>

      <div className={admin.toolbar}>
        <label className={admin.field}>
          검색
          <input
            className={admin.input}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="제목"
          />
        </label>
        <label className={admin.field}>
          상태
          <select
            className={admin.select}
            value={status}
            onChange={(event) => setStatus(event.target.value as typeof status)}
          >
            <option value="all">전체</option>
            <option value="published">게시</option>
            <option value="draft">미게시</option>
          </select>
        </label>
      </div>

      <div className={admin.tableWrap}>
        <table className={admin.table}>
          <thead>
            <tr>
              <th>제목</th>
              <th>상태</th>
              <th>수정일</th>
              <th aria-label="작업" />
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={4} className={admin.tableLoading}>
                  불러오는 중…
                </td>
              </tr>
            ) : visible.length === 0 ? (
              <tr>
                <td colSpan={4} className={admin.tableEmpty}>
                  <EmptyState message="글이 없습니다." icon="file" />
                </td>
              </tr>
            ) : (
              visible.map((post) => (
                <tr key={post.id}>
                  <td>
                    <Link href={`/admin/posts/edit/?id=${post.id}`}>{post.title}</Link>
                  </td>
                  <td>
                    <span className={statusClass(post.status)}>{postStatusLabel(post.status)}</span>
                  </td>
                  <td className={admin.meta}>{formatDateTime(post.updated_at)}</td>
                  <td>
                    <div className={admin.actions}>
                      <button
                        type="button"
                        className={admin.btnDanger}
                        onClick={() => {
                          if (!window.confirm(`「${post.title}」을(를) 삭제할까요?`)) return;
                          void deletePost(post.id).then((result) => {
                            if (!result.ok) toast(result.error ?? "삭제 실패", "error");
                            else {
                              toast("삭제했습니다.", "success");
                              void reload();
                            }
                          });
                        }}
                      >
                        삭제
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}