"use client";

import { useEffect, useState } from "react";
import { AdminGuard } from "@/components/admin/AdminGuard";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { slugify } from "@/lib/utils/slug";
import type { Tag } from "@/types/database";
import { EmptyState } from "@/components/ui/EmptyState";

interface TagRow extends Tag {
  count: number;
}

export default function AdminTagsPage() {
  return (
    <AdminGuard>
      <TagsAdmin />
    </AdminGuard>
  );
}

function TagsAdmin() {
  const [rows, setRows] = useState<TagRow[]>([]);
  const [name, setName] = useState("");
  const [editing, setEditing] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    const client = getSupabaseBrowserClient();
    if (!client) return;
    const [{ data: tags }, { data: links }] = await Promise.all([
      client.from("tags").select("*").order("name"),
      client.from("post_tags").select("tag_id"),
    ]);
    const counts = new Map<string, number>();
    for (const link of links ?? []) {
      counts.set(link.tag_id, (counts.get(link.tag_id) ?? 0) + 1);
    }
    setRows((tags ?? []).map((tag) => ({ ...(tag as Tag), count: counts.get(tag.id) ?? 0 })));
  };

  useEffect(() => {
    void load();
  }, []);

  async function add() {
    const client = getSupabaseBrowserClient();
    if (!client || !name.trim()) return;
    const { error: insertError } = await client.from("tags").insert({
      name: name.trim(),
      slug: slugify(name),
    });
    if (insertError) setError(insertError.message);
    else {
      setError(null);
      setName("");
      await load();
    }
  }

  async function save(id: string) {
    const client = getSupabaseBrowserClient();
    if (!client || !editName.trim()) return;
    const { error: updateError } = await client
      .from("tags")
      .update({ name: editName.trim(), slug: slugify(editName) })
      .eq("id", id);
    if (updateError) setError(updateError.message);
    else {
      setEditing(null);
      setError(null);
      await load();
    }
  }

  async function remove(row: TagRow) {
    const client = getSupabaseBrowserClient();
    if (!client) return;
    const message =
      row.count > 0
        ? `이 태그는 글 ${row.count}개에서 사용 중입니다. 삭제할까요?`
        : "태그를 삭제할까요?";
    if (!window.confirm(message)) return;
    const { error: deleteError } = await client.from("tags").delete().eq("id", row.id);
    if (deleteError) setError(deleteError.message);
    else await load();
  }

  return (
    <div>
      <h1>태그</h1>
      {error ? <p role="alert">{error}</p> : null}
      <form
        onSubmit={(event) => {
          event.preventDefault();
          void add();
        }}
        style={{ display: "flex", gap: "0.5rem", marginBottom: "1.5rem" }}
      >
        <label>
          이름
          <input value={name} onChange={(event) => setName(event.target.value)} required />
        </label>
        <button type="submit">추가</button>
      </form>
      {rows.length === 0 ? (
        <EmptyState message="태그가 없습니다." icon="inbox" />
      ) : (
        <ul>
          {rows.map((row) => (
            <li key={row.id}>
              {editing === row.id ? (
                <>
                  <input value={editName} onChange={(event) => setEditName(event.target.value)} />
                  <button type="button" onClick={() => void save(row.id)}>
                    저장
                  </button>
                  <button type="button" onClick={() => setEditing(null)}>
                    취소
                  </button>
                </>
              ) : (
                <>
                  {row.name} ({row.slug}) · 글 {row.count}개{" "}
                  <button
                    type="button"
                    onClick={() => {
                      setEditing(row.id);
                      setEditName(row.name);
                    }}
                  >
                    수정
                  </button>
                  <button type="button" onClick={() => void remove(row)}>
                    삭제
                  </button>
                </>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
