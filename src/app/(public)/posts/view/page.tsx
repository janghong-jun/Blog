import { Suspense } from "react";
import type { Metadata } from "next";
import { PostViewClient } from "@/components/blog/PostViewClient";

export const metadata: Metadata = {
  title: "글 보기",
};

export default function PostViewPage() {
  return (
    <Suspense fallback={<p className="page-status">글을 불러오는 중…</p>}>
      <PostViewClient />
    </Suspense>
  );
}