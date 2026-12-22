"use client";

import { useEffect, useState } from "react";
import { AdminGuard } from "@/components/admin/AdminGuard";
import { uploadMedia } from "@/features/posts/admin";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { EmptyState } from "@/components/ui/EmptyState";

interface MediaFile {
  name: string;
  url: string;
  size: number | null;
}

export default function AdminMediaPage() {
  return (
    <AdminGuard>
      <MediaAdmin />
    </AdminGuard>
  );
}

function MediaAdmin() {
  const [error, setError] = useState<string | null>(null);
  const [files, setFiles] = useState<MediaFile[]>([]);

  async function listBucket() {
    const client = getSupabaseBrowserClient();
    if (!client) return;
    const { data, error: listError } = await client.storage.from("blog-media").list("", {
      limit: 100,
      sortBy: { column: "created_at", order: "desc" },
    });
    if (listError) {
      setError(listError.message);
      return;
    }
    setFiles(
      (data ?? [])
        .filter((file) => file.name && file.id)
        .map((file) => {
          const { data: pub } = client.storage.from("blog-media").getPublicUrl(file.name);
          return {
            name: file.name,
            url: pub.publicUrl,
            size: file.metadata?.size ?? null,
          };
        }),
    );
  }

  useEffect(() => {
    void (async () => {
      const client = getSupabaseBrowserClient();
      if (!client) return;
      const { data, error: listError } = await client.storage.from("blog-media").list("", {
        limit: 100,
        sortBy: { column: "created_at", order: "desc" },
      });
      if (listError) {
        setError(listError.message);
        return;
      }
      setFiles(
        (data ?? [])
          .filter((file) => file.name && file.id)
          .map((file) => {
            const { data: pub } = client.storage.from("blog-media").getPublicUrl(file.name);
            return {
              name: file.name,
              url: pub.publicUrl,
              size: typeof file.metadata?.size === "number" ? file.metadata.size : null,
            };
          }),
      );
    })();
  }, []);

  async function onUpload(file: File) {
    setError(null);
    const res = await uploadMedia(file);
    if (res.error) setError(res.error);
    else await listBucket();
  }

  async function remove(name: string) {
    const client = getSupabaseBrowserClient();
    if (!client) return;
    if (!window.confirm("이미지를 삭제할까요?")) return;
    const { error: deleteError } = await client.storage.from("blog-media").remove([name]);
    if (deleteError) setError(deleteError.message);
    else await listBucket();
  }

  return (
    <div>
      <h1>미디어</h1>
      <p>JPEG, PNG, WebP, GIF · 최대 5MB</p>
      <input
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif"
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) void onUpload(file);
        }}
      />
      <button type="button" onClick={() => void listBucket()}>
        목록 새로고침
      </button>
      {error ? <p role="alert">{error}</p> : null}
      {files.length === 0 ? <EmptyState message="업로드된 이미지가 없습니다." icon="image" /> : null}
      <ul>
        {files.map((file) => (
          <li key={file.name}>
            <a href={file.url} target="_blank" rel="noreferrer">
              {file.name}
            </a>
            {file.size ? ` · ${Math.ceil(file.size / 1024)}KB` : ""}
            <button type="button" onClick={() => void navigator.clipboard.writeText(file.url)}>
              URL 복사
            </button>
            <button type="button" onClick={() => void remove(file.name)}>
              삭제
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
