"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { JSONContent } from "@tiptap/react";
import { TiptapEditor } from "@/components/editor/TiptapEditor";
import { TiptapStatic } from "@/components/editor/TiptapStatic";
import { slugify } from "@/lib/utils/slug";
import { withBasePath } from "@/lib/paths";
import {
  type PostFormState,
  savePost,
  uploadMedia,
} from "@/features/posts/admin";
import type { Category, PostStatus } from "@/types/database";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import styles from "./PostEditor.module.scss";

const emptyContent: JSONContent = { type: "doc", content: [{ type: "paragraph" }] };

type SaveStatus = "idle" | "saving" | "saved" | "error";

interface PostEditorProps {
  postId?: string;
}

function toLocalInput(iso: string): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function snapshotOf(form: PostFormState): string {
  const rest: Omit<PostFormState, "updated_at"> & { updated_at?: undefined } = {
    ...form,
    updated_at: undefined,
  };
  delete rest.updated_at;
  return JSON.stringify(rest);
}

export function PostEditor({ postId }: PostEditorProps) {
  const [categories, setCategories] = useState<Category[]>([]);
  const [form, setForm] = useState<PostFormState>({
    title: "",
    slug: "",
    excerpt: "",
    content: emptyContent,
    thumbnail_url: "",
    category_id: "",
    tagNames: "",
    status: "draft",
    published_at: "",
    is_featured: false,
  });
  const [slugTouched, setSlugTouched] = useState(false);
  const [preview, setPreview] = useState(false);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>("idle");
  const [error, setError] = useState<string | null>(null);
  const [ready, setReady] = useState(!postId);
  const lastSavedRef = useRef<string>("");
  const formRef = useRef(form);
  const queueRef = useRef<Promise<void>>(Promise.resolve());
  formRef.current = form;

  useEffect(() => {
    const client = getSupabaseBrowserClient();
    if (!client) return;
    client
      .from("categories")
      .select("*")
      .order("sort_order")
      .then(({ data }) => setCategories((data ?? []) as Category[]));
  }, []);

  useEffect(() => {
    if (!postId) return;
    const client = getSupabaseBrowserClient();
    if (!client) {
      setReady(true);
      return;
    }
    (async () => {
      const { data: post } = await client.from("posts").select("*").eq("id", postId).single();
      if (!post) {
        setError("글을 불러오지 못했습니다.");
        setReady(true);
        return;
      }
      const { data: pts } = await client.from("post_tags").select("tag_id").eq("post_id", postId);
      const tagIds = (pts ?? []).map((row) => row.tag_id);
      let tagNames = "";
      if (tagIds.length) {
        const { data: tags } = await client.from("tags").select("name").in("id", tagIds);
        tagNames = (tags ?? []).map((tag) => tag.name).join(", ");
      }
      const next: PostFormState = {
        id: post.id,
        title: post.title,
        slug: post.slug,
        excerpt: post.excerpt ?? "",
        content: (post.content as JSONContent) ?? emptyContent,
        thumbnail_url: post.thumbnail_url ?? "",
        category_id: post.category_id ?? "",
        tagNames,
        status: post.status as PostStatus,
        published_at: post.published_at ?? "",
        updated_at: post.updated_at,
        is_featured: Boolean(post.is_featured),
      };
      setForm(next);
      setSlugTouched(true);
      lastSavedRef.current = snapshotOf(next);
      setReady(true);
    })();
  }, [postId]);

  const persist = useCallback(async () => {
    const run = async () => {
      if (!ready) return;
      const current = formRef.current;
      if (!current.title.trim()) return;
      const snapshot = snapshotOf(current);
      if (snapshot === lastSavedRef.current) {
        setSaveStatus("saved");
        return;
      }
      setSaveStatus("saving");
      const result = await savePost({ ...current, id: current.id ?? postId });
      if (!result.ok) {
        setSaveStatus("error");
        setError(result.error ?? "저장 실패");
        return;
      }
      lastSavedRef.current = snapshot;
      setSaveStatus("saved");
      setError(null);
      setForm((currentForm) => ({
        ...currentForm,
        id: result.id ?? currentForm.id,
        updated_at: result.updated_at ?? currentForm.updated_at,
      }));
      formRef.current = {
        ...formRef.current,
        id: result.id ?? formRef.current.id,
        updated_at: result.updated_at ?? formRef.current.updated_at,
      };
      if (result.id && !postId) {
        window.history.replaceState(null, "", withBasePath(`/admin/posts/edit/?id=${result.id}`));
      }
    };

    const next = queueRef.current.then(run, run);
    queueRef.current = next;
    return next;
  }, [postId, ready]);

  useEffect(() => {
    if (!ready) return;
    const timer = window.setInterval(() => {
      void persist();
    }, 30_000);
    return () => window.clearInterval(timer);
  }, [persist, ready]);

  useEffect(() => {
    const handler = (event: BeforeUnloadEvent) => {
      if (snapshotOf(formRef.current) !== lastSavedRef.current) {
        event.preventDefault();
      }
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, []);

  async function onThumbnailUpload(file: File) {
    const res = await uploadMedia(file);
    if (res.error) setError(res.error);
    else if (res.url) setForm((current) => ({ ...current, thumbnail_url: res.url! }));
  }

  async function publish() {
    const next: PostFormState = {
      ...formRef.current,
      status: "published",
      published_at: formRef.current.published_at || new Date().toISOString(),
    };
    formRef.current = next;
    setForm(next);
    await persist();
  }

  if (!ready) return <p>글을 불러오는 중…</p>;

  return (
    <div className={styles.editor}>
      <div className={styles.top}>
        <h1>{form.id ? "글 수정" : "새 글"}</h1>
        <p className={styles.save} aria-live="polite">
          {saveStatus === "saving" && "저장 중…"}
          {saveStatus === "saved" && "저장됨"}
          {saveStatus === "error" && "저장 실패"}
        </p>
      </div>
      {error ? (
        <p className={styles.error} role="alert">
          {error}
        </p>
      ) : null}
      <label>
        제목
        <input
          value={form.title}
          onChange={(event) =>
            setForm((current) => ({
              ...current,
              title: event.target.value,
              slug: slugTouched ? current.slug : slugify(event.target.value),
            }))
          }
        />
      </label>
      <label>
        Slug
        <input
          value={form.slug}
          onChange={(event) => {
            setSlugTouched(true);
            setForm((current) => ({ ...current, slug: slugify(event.target.value) }));
          }}
        />
      </label>
      <label>
        요약
        <textarea
          rows={2}
          value={form.excerpt}
          onChange={(event) => setForm((current) => ({ ...current, excerpt: event.target.value }))}
        />
      </label>
      <div className={styles.row}>
        <label>
          카테고리
          <select
            value={form.category_id}
            onChange={(event) => setForm((current) => ({ ...current, category_id: event.target.value }))}
          >
            <option value="">선택</option>
            {categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          상태
          <select
            value={form.status}
            onChange={(event) =>
              setForm((current) => ({ ...current, status: event.target.value as PostStatus }))
            }
          >
            <option value="draft">임시 저장</option>
            <option value="published">공개</option>
            <option value="private">비공개</option>
          </select>
        </label>
      </div>
      <label>
        발행일
        <input
          type="datetime-local"
          value={toLocalInput(form.published_at)}
          onChange={(event) =>
            setForm((current) => ({
              ...current,
              published_at: event.target.value ? new Date(event.target.value).toISOString() : "",
            }))
          }
        />
      </label>
      <label className={styles.check}>
        <input
          type="checkbox"
          checked={form.is_featured}
          onChange={(event) => setForm((current) => ({ ...current, is_featured: event.target.checked }))}
        />
        주요 글로 표시
      </label>
      <label>
        태그 (쉼표 구분)
        <input
          value={form.tagNames}
          onChange={(event) => setForm((current) => ({ ...current, tagNames: event.target.value }))}
        />
      </label>
      <label>
        대표 이미지 URL
        <input
          value={form.thumbnail_url}
          onChange={(event) => setForm((current) => ({ ...current, thumbnail_url: event.target.value }))}
        />
      </label>
      <label className={styles.file}>
        이미지 업로드
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp,image/gif"
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) void onThumbnailUpload(file);
          }}
        />
      </label>
      <div className={styles.previewToggle}>
        <button type="button" onClick={() => setPreview((value) => !value)} aria-pressed={preview}>
          {preview ? "편집" : "미리보기"}
        </button>
      </div>
      {preview ? (
        <TiptapStatic content={form.content} />
      ) : (
        <TiptapEditor
          value={form.content as JSONContent}
          onChange={(content) => setForm((current) => ({ ...current, content }))}
          onUploadError={setError}
        />
      )}
      <div className={styles.actions}>
        <button type="button" onClick={() => void persist()}>
          임시 저장
        </button>
        <button type="button" onClick={() => void publish()}>
          발행
        </button>
      </div>
      <p className={styles.hint}>
        공개 글의 정적 HTML은 GitHub Actions로 다시 빌드한 뒤에 검색엔진 페이지에 반영됩니다.
      </p>
    </div>
  );
}
