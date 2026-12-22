"use client";

import { useEffect, useState } from "react";
import { AdminGuard } from "@/components/admin/AdminGuard";
import { useToast } from "@/components/admin/Toast";
import admin from "@/components/admin/admin.module.scss";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import type { Category } from "@/types/database";
import { slugify } from "@/lib/utils/slug";
import { EmptyState } from "@/components/ui/EmptyState";

export default function AdminCategoriesPage() {
  return (
    <AdminGuard>
      <CategoriesAdmin />
    </AdminGuard>
  );
}

function CategoriesAdmin() {
  const { toast } = useToast();
  const [rows, setRows] = useState<Category[]>([]);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [editing, setEditing] = useState<Category | null>(null);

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
    if (insertError) toast(insertError.message, "error");
    else {
      toast("카테고리를 추가했습니다.", "success");
      setName("");
      setDescription("");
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
    if (updateError) toast(updateError.message, "error");
    else {
      toast("저장했습니다.", "success");
      setEditing(null);
      await load();
    }
  }

  async function remove(row: Category) {
    const client = getSupabaseBrowserClient();
    if (!client) return;
    if (!window.confirm("삭제할까요? 연결된 글의 카테고리는 해제됩니다.")) return;
    const { error: deleteError } = await client.from("categories").delete().eq("id", row.id);
    if (deleteError) toast(deleteError.message, "error");
    else {
      toast("삭제했습니다.", "success");
      await load();
    }
  }

  return (
    <div className={admin.page}>
      <header className={admin.pageHeader}>
        <div>
          <h1 className={admin.pageTitle}>카테고리</h1>
          <p className={admin.lead}>선택 사항입니다. 글 편집 화면 고급 설정에서만 지정합니다.</p>
        </div>
      </header>

      <form onSubmit={add} className={`${admin.card} ${admin.toolbar}`}>
        <label className={admin.field}>
          이름
          <input className={admin.input} value={name} onChange={(event) => setName(event.target.value)} required />
        </label>
        <label className={admin.field}>
          설명
          <input
            className={admin.input}
            value={description}
            onChange={(event) => setDescription(event.target.value)}
          />
        </label>
        <button type="submit" className={admin.btnPrimary}>
          추가
        </button>
      </form>

      <div className={admin.tableWrap}>
        <table className={admin.table}>
          <thead>
            <tr>
              <th>이름</th>
              <th>Slug</th>
              <th>글 수</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td colSpan={4} className={admin.tableEmpty}>
                  <EmptyState message="카테고리가 없습니다." icon="inbox" />
                </td>
              </tr>
            ) : (
              rows.map((row) => (
                <tr key={row.id}>
                  <td>{row.name}</td>
                  <td className={admin.meta}>{row.slug}</td>
                  <td>{counts[row.id] ?? 0}</td>
                  <td>
                    <div className={admin.actions}>
                      <button type="button" className={admin.btn} onClick={() => setEditing(row)}>
                        수정
                      </button>
                      <button type="button" className={admin.btnDanger} onClick={() => void remove(row)}>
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

      {editing ? (
        <form onSubmit={saveEdit} className={admin.card}>
          <h2 className={admin.pageTitle} style={{ fontSize: "1.125rem" }}>
            수정
          </h2>
          <div className={admin.toolbar}>
            <label className={admin.field}>
              이름
              <input
                className={admin.input}
                value={editing.name}
                onChange={(event) => setEditing({ ...editing, name: event.target.value })}
              />
            </label>
            <label className={admin.field}>
              Slug
              <input
                className={admin.input}
                value={editing.slug}
                onChange={(event) => setEditing({ ...editing, slug: slugify(event.target.value) })}
              />
            </label>
            <label className={admin.field}>
              설명
              <input
                className={admin.input}
                value={editing.description ?? ""}
                onChange={(event) => setEditing({ ...editing, description: event.target.value })}
              />
            </label>
            <label className={admin.field}>
              정렬
              <input
                className={admin.input}
                type="number"
                value={editing.sort_order}
                onChange={(event) => setEditing({ ...editing, sort_order: Number(event.target.value) })}
              />
            </label>
            <button type="submit" className={admin.btnPrimary}>
              저장
            </button>
          </div>
        </form>
      ) : null}
    </div>
  );
}