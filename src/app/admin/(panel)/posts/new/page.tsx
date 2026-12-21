"use client";

import { AdminGuard } from "@/components/admin/AdminGuard";
import { PostEditor } from "@/components/admin/PostEditor";

export default function NewPostPage() {
  return (
    <AdminGuard>
      <PostEditor />
    </AdminGuard>
  );
}