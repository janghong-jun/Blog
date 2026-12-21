import type { Metadata } from "next";
import { PostsListClient } from "@/components/blog/PostsListClient";

export const metadata: Metadata = {
  title: "글 목록",
};

export default function PostsPage() {
  return (
    <div>
      <header>
        <h1>글</h1>
        <p style={{ color: "var(--text-secondary)" }}>기록과 생각을 모았습니다.</p>
      </header>
      <PostsListClient />
    </div>
  );
}