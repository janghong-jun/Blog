"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { AdminGuard } from "@/components/admin/AdminGuard";
import { PostEditor } from "@/components/admin/PostEditor";

function EditPost() {
  const params = useSearchParams();
  const id = params.get("id") ?? undefined;
  return (
    <AdminGuard>
      <PostEditor postId={id} />
    </AdminGuard>
  );
}

export default function EditPostPage() {
  return (
    <Suspense fallback={<p className="page-status">글을 불러오는 중…</p>}>
      <EditPost />
    </Suspense>
  );
}
