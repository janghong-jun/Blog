"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { slugify } from "@/lib/utils/slug";
import { postViewHref } from "@/lib/paths";
import {
  contentJsonToHtml,
  excerptCopiesBody,
  isTiptapDoc,
  stripHtml,
} from "@/lib/content/html";
import {
  type PostFormState,
  deletePost,
  savePost,
  uploadMedia,
} from "@/features/posts/admin";
import type { Category, PostStatus } from "@/types/database";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { useToast } from "@/components/admin/Toast";
import { EmptyState } from "@/components/ui/EmptyState";
import { tiptapDocToHtml } from "@/lib/content/tiptap";
import { highlightHtml } from "@/lib/content/highlight";
import tiptapStyles from "@/components/editor/TiptapRenderer.module.scss";
import admin from "./admin.module.scss";
import styles from "./PostEditor.module.scss";

const TiptapEditor = dynamic(
  () => import("@/components/editor/TiptapEditor").then((m) => m.TiptapEditor),
  {
    ssr: false,
    loading: () => <p className={admin.meta}>에디터를 불러오는 중…</p>,
  },
);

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

const emptyForm = (): PostFormState => ({
  title: "",
  slug: "",
  excerpt: "",
  htmlBody: "",
  thumbnail_url: "",
  category_id: "",
  status: "draft",
  published_at: "",
});

export function PostEditor({ postId }: PostEditorProps) {
  const router = useRouter();
  const { toast } = useToast();
  const [categories, setCategories] = useState<Category[]>([]);
  const [form, setForm] = useState<PostFormState>(emptyForm());
  const [slugTouched, setSlugTouched] = useState(false);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [preview, setPreview] = useState(false);
  const [saving, setSaving] = useState(false);
  const [ready, setReady] = useState(!postId);
  const [editSource, setEditSource] = useState(false);
  const [uploadingThumb, setUploadingThumb] = useState(false);
  const dirtyRef = useRef(false);
  const thumbInputRef = useRef<HTMLInputElement>(null);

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
      const { data: post, error } = await client
        .from("posts")
        .select("*")
        .eq("id", postId)
        .single();
      if (error || !post) {
        toast("글을 불러오지 못했습니다.", "error");
        setReady(true);
        return;
      }
      const htmlStored = contentJsonToHtml(post.content);
      const fromTiptap = htmlStored === null && isTiptapDoc(post.content);
      const htmlBody =
        htmlStored ?? (fromTiptap ? tiptapDocToHtml(post.content) : "");
      const next: PostFormState = {
        id: post.id,
        title: post.title,
        slug: post.slug,
        excerpt:
          post.excerpt && excerptCopiesBody(post.excerpt, post.content)
            ? ""
            : (post.excerpt ?? ""),
        htmlBody,
        thumbnail_url: post.thumbnail_url ?? "",
        category_id: post.category_id ?? "",
        status: post.status as PostStatus,
        published_at: post.published_at ?? "",
        updated_at: post.updated_at,
      };
      setForm(next);
      setSlugTouched(true);
      dirtyRef.current = false;
      setReady(true);
    })();
  }, [postId, toast]);

  const isEditing = Boolean(form.id ?? postId);

  const persist = useCallback(async () => {
    setSaving(true);
    const payload: PostFormState = {
      ...form,
      published_at:
        form.status === "published"
          ? form.published_at || new Date().toISOString()
          : form.published_at,
    };
    if (!payload.htmlBody.trim() && !payload.title.trim()) {
      toast("제목 또는 본문을 입력해 주세요.", "error");
      setSaving(false);
      return;
    }
    const result = await savePost({ ...payload, id: payload.id ?? postId });
    setSaving(false);
    if (!result.ok) {
      toast(result.error ?? "등록·수정에 실패했습니다.", "error");
      return;
    }
    dirtyRef.current = false;
    const wasNew = !isEditing;
    setForm((current) => ({
      ...current,
      id: result.id ?? current.id,
      updated_at: result.updated_at ?? current.updated_at,
      status: payload.status,
      published_at: payload.published_at,
    }));
    toast(wasNew ? "등록했습니다." : "수정했습니다.", "success");
    router.push("/admin/posts/");
  }, [form, isEditing, postId, router, toast]);

  useEffect(() => {
    const handler = (event: BeforeUnloadEvent) => {
      if (dirtyRef.current) event.preventDefault();
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, []);

  async function onThumbnailUpload(file: File) {
    setUploadingThumb(true);
    const res = await uploadMedia(file);
    setUploadingThumb(false);
    if (thumbInputRef.current) thumbInputRef.current.value = "";
    if (res.error) toast(res.error, "error");
    else if (res.url) {
      setForm((current) => ({ ...current, thumbnail_url: res.url! }));
      dirtyRef.current = true;
      toast("썸네일을 등록했습니다.", "success");
    }
  }

  function clearThumbnail() {
    patch("thumbnail_url", "");
    if (thumbInputRef.current) thumbInputRef.current.value = "";
  }

  function patch<K extends keyof PostFormState>(
    key: K,
    value: PostFormState[K],
  ) {
    dirtyRef.current = true;
    setForm((current) => ({ ...current, [key]: value }));
  }

  async function onDelete() {
    const id = form.id ?? postId;
    if (!id) return;
    if (!window.confirm(`「${form.title || "이 글"}」을(를) 삭제할까요?`))
      return;
    setSaving(true);
    const result = await deletePost(id);
    setSaving(false);
    if (!result.ok) {
      toast(result.error ?? "삭제에 실패했습니다.", "error");
      return;
    }
    dirtyRef.current = false;
    toast("삭제했습니다.", "success");
    router.push("/admin/posts/");
  }

  if (!ready) {
    return <p className={admin.meta}>글을 불러오는 중…</p>;
  }

  const plainLen = stripHtml(form.htmlBody).length;

  return (
    <div className={`${admin.page} ${styles.wrap}`}>
      <header className={admin.pageHeader}>
        <div>
          <h1 className={admin.pageTitle}>{form.id ? "글 수정" : "새 글"}</h1>
          <p className={admin.lead}>
            Tiptap 리치 에디터로 작성합니다. 아래 상태(미게시/게시)에 맞춰
            등록·수정합니다.
          </p>
        </div>
      </header>

      {form.status === "published" && form.slug ? (
        <p className={admin.meta}>
          게시 링크:{" "}
          <Link
            href={postViewHref(form.slug)}
            target="_blank"
            rel="noopener noreferrer"
          >
            글 보기
          </Link>
        </p>
      ) : null}

      <div className={styles.main}>
        <label className={styles.titleField}>
          <span className="visually-hidden">제목</span>
          <input
            className={styles.titleInput}
            placeholder="제목"
            value={form.title}
            onChange={(event) => {
              const title = event.target.value;
              setForm((current) => ({
                ...current,
                title,
                slug: slugTouched ? current.slug : slugify(title),
              }));
              dirtyRef.current = true;
            }}
          />
        </label>

        <div className={styles.bodyHeader}>
          <span className={admin.meta}>본문 · 약 {plainLen}자</span>
          <div className={styles.bodyActions}>
            <button
              type="button"
              className={admin.btnGhost}
              onClick={() => setEditSource((v) => !v)}
              aria-pressed={editSource}
            >
              {editSource ? "에디터" : "HTML"}
            </button>
            <button
              type="button"
              className={admin.btnGhost}
              onClick={() => setPreview((value) => !value)}
              aria-pressed={preview}
              disabled={editSource}
            >
              {preview ? "편집" : "미리보기"}
            </button>
          </div>
        </div>

        {preview ? (
          <div
            className={`${styles.previewBox} ${tiptapStyles.prose} ${styles.preview}`}
            dangerouslySetInnerHTML={{
              __html: highlightHtml(form.htmlBody || "<p>(비어 있음)</p>"),
            }}
          />
        ) : editSource ? (
          <textarea
            className={styles.htmlArea}
            rows={22}
            spellCheck={false}
            placeholder="<p>HTML 소스</p>"
            value={form.htmlBody}
            onChange={(event) => patch("htmlBody", event.target.value)}
          />
        ) : (
          <TiptapEditor
            html={form.htmlBody}
            onChangeHtml={(html) => patch("htmlBody", html)}
            onUploadError={(message) => toast(message, "error")}
          />
        )}

        <label className={admin.field}>
          요약 (선택, 비우면 본문에서 자동 생성)
          <textarea
            className={admin.textarea}
            rows={2}
            value={form.excerpt}
            onChange={(event) => patch("excerpt", event.target.value)}
          />
        </label>

        <div className={admin.toolbar}>
          <label className={admin.field}>
            상태
            <select
              className={admin.select}
              value={form.status}
              onChange={(event) =>
                patch("status", event.target.value as PostStatus)
              }
            >
              <option value="draft">미게시</option>
              <option value="published">게시</option>
            </select>
          </label>
          <button
            type="button"
            className={admin.btnGhost}
            onClick={() => setShowAdvanced((value) => !value)}
          >
            {showAdvanced ? "고급 숨기기" : "고급 설정"}
          </button>
        </div>

        {showAdvanced ? (
          <div className={`${admin.card} ${styles.advanced}`}>
            <label className={admin.field}>
              Slug (URL 경로)
              <input
                className={admin.input}
                value={form.slug}
                onChange={(event) => {
                  setSlugTouched(true);
                  patch("slug", slugify(event.target.value));
                }}
              />
            </label>
            <label className={admin.field}>
              카테고리 (선택)
              <select
                className={admin.select}
                value={form.category_id}
                onChange={(event) => patch("category_id", event.target.value)}
              >
                <option value="">없음</option>
                {categories.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))}
              </select>
            </label>
            <div className={styles.thumbField}>
              <p className={styles.thumbLabel}>썸네일</p>
              <div className={styles.thumbPreview}>
                {form.thumbnail_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={form.thumbnail_url} alt="썸네일 미리보기" />
                ) : (
                  <EmptyState
                    message="등록된 이미지가 없습니다."
                    icon="image"
                    compact
                  />
                )}
              </div>
              <div className={styles.thumbActions}>
                <label className={styles.fileBtn}>
                  <input
                    ref={thumbInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/gif"
                    disabled={uploadingThumb}
                    onChange={(event) => {
                      const file = event.target.files?.[0];
                      if (file) void onThumbnailUpload(file);
                    }}
                  />
                  {uploadingThumb
                    ? "업로드 중…"
                    : form.thumbnail_url
                      ? "이미지 변경"
                      : "이미지 등록"}
                </label>
                {form.thumbnail_url ? (
                  <button
                    type="button"
                    className={admin.btn}
                    onClick={clearThumbnail}
                  >
                    제거
                  </button>
                ) : null}
              </div>
              <p className={admin.meta}>JPEG, PNG, WebP, GIF · 최대 5MB</p>
            </div>
            <label className={admin.field}>
              게시일
              <input
                className={admin.input}
                type="datetime-local"
                value={toLocalInput(form.published_at)}
                onChange={(event) =>
                  patch(
                    "published_at",
                    event.target.value
                      ? new Date(event.target.value).toISOString()
                      : "",
                  )
                }
              />
            </label>
          </div>
        ) : null}
      </div>

      <div className={styles.formActions}>
        <Link href="/admin/posts/" className={admin.btnGhost}>
          목록
        </Link>
        {isEditing ? (
          <button
            type="button"
            className={admin.btnDanger}
            disabled={saving}
            onClick={() => void onDelete()}
          >
            삭제
          </button>
        ) : null}
        <button
          type="button"
          className={admin.btnPrimary}
          disabled={saving}
          onClick={() => void persist()}
        >
          {saving ? "처리 중…" : isEditing ? "수정" : "등록"}
        </button>
      </div>
    </div>
  );
}
