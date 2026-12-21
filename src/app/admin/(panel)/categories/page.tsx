"use client";

import { useEffect, useState } from "react";
import { AdminGuard } from "@/components/admin/AdminGuard";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import type { Category } from "@/types/database";
import { slugify } from "@/lib/utils/slug";

export default function AdminCategoriesPage() {
  return (
    <AdminGuard>
      <CategoriesAdmin />
    </AdminGuard>
  );
}

function CategoriesAdmin() {
  const [rows, setRows] = useState<Category[]>([]);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [editing, setEditing] = useState<Category | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    const client = getSupabaseBrowserClient();
    if (!client) return;
    const [{ data }, { data: posts }] = await Promise.all([
      client.from("categories").select("*").order("sort_order"),
      client.from("posts").select("category_id"),
    ]);
    const nextCounts: Record<string, number> = {};
    for (const post of posts ?? []) {
      if (!post.category_id) continue;
      nextCounts[post.category_id] = (nextCounts[post.category_id] ?? 0) + 1;
    }
    setCounts(nextCounts);
    setRows((data ?? []) as Category[]);
  };

  useEffect(() => {
    void load();
  }, []);

  async function add(event: React.FormEvent) {
    event.preventDefault();
    const client = getSupabaseBrowserClient();
    if (!client || !name.trim()) return;
    const { error: insertError } = await client.from("categories").insert({
      name: name.trim(),
      slug: slugify(name),
      description: description.trim() || null,
      sort_order: rows.length + 1,
    });
    if (insertError) setError(insertError.message);
    else {
      setName("");
      setDescription("");
      setError(null);
      await load();
    }
  }

  async function saveEdit(event: React.FormEvent) {
    event.preventDefault();
    const client = getSupabaseBrowserClient();
    if (!client || !editing) return;
    const { error: updateError } = await client
      .from("categories")
      .update({
        name: editing.name.trim(),
        slug: slugify(editing.slug || editing.name),
        description: editing.description,
        sort_order: editing.sort_order,
      })
      .eq("id", editing.id);
    if (updateError) setError(updateError.message);
    else {
      setEditing(null);
      setError(null);
      await load();
    }
  }

  async function remove(row: Category) {
    const client = getSupabaseBrowserClient();
    if (!client) return;
    if (!window.confirm("삭제할까요? 연결된 글의 카테고리는 해제됩니다.")) return;
    const { error: deleteError } = await client.from("categories").delete().eq("id", row.id);
    if (deleteError) setError(deleteError.message);
    else await load();
  }

  return (
    <div>
      <h1>카테고리</h1>
      {error ? <p role="alert">{error}</p> : null}
      <form onSubmit={add} style={{ display: "grid", gap: "0.5rem", maxWidth: "24rem" }}>
        <label>
          이름
          <input value={name} onChange={(event) => setName(event.target.value)} required />
        </label>
        <label>
          설명
          <input value={description} onChange={(event) => setDescription(event.target.value)} />
        </label>
        <button type="submit">추가</button>
      </form>
      <ul>
        {rows.map((row) => (
          <li key={row.id}>
            {row.name} ({row.slug}) · 글 {counts[row.id] ?? 0}개{" "}
            <button type="button" onClick={() => setEditing(row)}>
              수정
            </button>
            <button type="button" onClick={() => void remove(row)}>
              삭제
            </button>
          </li>
        ))}
      </ul>
      {editing ? (
        <form onSubmit={saveEdit} style={{ display: "grid", gap: "0.5rem", maxWidth: "24rem" }}>
          <h2>수정</h2>
          <label>
            이름
            <input
              value={editing.name}
              onChange={(event) => setEditing({ ...editing, name: event.target.value })}
            />
          </label>
          <label>
            Slug
            <input
              value={editing.slug}
              onChange={(event) => setEditing({ ...editing, slug: slugify(event.target.value) })}
            />
          </label>
          <label>
            설명
            <input
              value={editing.description ?? ""}
              onChange={(event) => setEditing({ ...editing, description: event.target.value })}
            />
          </label>
          <label>
            정렬
            <input
              type="number"
              value={editing.sort_order}
              onChange={(event) => setEditing({ ...editing, sort_order: Number(event.target.value) })}
            />
          </label>
          <button type="submit">저장</button>
        </form>
      ) : null}
    </div>
  );
}
