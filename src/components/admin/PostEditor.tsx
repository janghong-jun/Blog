"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { slugify } from "@/lib/utils/slug";
import { postViewHref, withBasePath } from "@/lib/paths";
import {
  contentJsonToHtml,
  isTiptapDoc,
  stripHtml,
} from "@/lib/content/html";
import {
  type PostFormState,
  savePost,
  uploadMedia,
} from "@/features/posts/admin";
import type { Category, PostStatus } from "@/types/database";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { useToast } from "@/components/admin/Toast";
import tiptapStyles from "@/components/editor/TiptapRenderer.module.scss";
import admin from "./admin.module.scss";
import styles from "./PostEditor.module.scss";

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
  const [legacyTiptap, setLegacyTiptap] = useState(false);
  const dirtyRef = useRef(false);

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
      const { data: post, error } = await client.from("posts").select("*").eq("id", postId).single();
      if (error || !post) {
        toast("글을 불러오지 못했습니다.", "error");
        setReady(true);
        return;
      }
      const html = contentJsonToHtml(post.content);
      const fromTiptap = html === null && isTiptapDoc(post.content);
      setLegacyTiptap(fromTiptap);
      const next: PostFormState = {
        id: post.id,
        title: post.title,
        slug: post.slug,
        excerpt: post.excerpt ?? "",
        htmlBody:
          html ??
          (fromTiptap
            ? "<!-- 이 글은 예전 에디터 형식입니다. HTML로 붙여 넣고 저장하면 변환됩니다. -->"
            : ""),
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

  const persist = useCallback(
    async (nextStatus?: PostStatus) => {
      setSaving(true);
      const payload: PostFormState = {
        ...form,
        status: nextStatus ?? form.status,
        published_at:
          nextStatus === "published"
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
        toast(result.error ?? "저장에 실패했습니다.", "error");
        return;
      }
      dirtyRef.current = false;
      setLegacyTiptap(false);
      setForm((current) => ({
        ...current,
        id: result.id ?? current.id,
        updated_at: result.updated_at ?? current.updated_at,
        status: payload.status,
        published_at: payload.published_at,
      }));
      if (payload.status === "published") {
        toast("글을 발행했습니다.", "success");
        router.push("/admin/posts/");
        return;
      }
      if (result.id && !postId) {
        window.history.replaceState(null, "", withBasePath(`/admin/posts/edit/?id=${result.id}`));
      }
      toast("저장했습니다.", "success");
    },
    [form, postId, router, toast],
  );

  useEffect(() => {
    const handler = (event: BeforeUnloadEvent) => {
      if (dirtyRef.current) event.preventDefault();
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, []);

  async function onThumbnailUpload(file: File) {
    const res = await uploadMedia(file);
    if (res.error) toast(res.error, "error");
    else if (res.url) {
      setForm((current) => ({ ...current, thumbnail_url: res.url! }));
      dirtyRef.current = true;
      toast("이미지를 업로드했습니다. URL 필드에 반영되었습니다.", "success");
    }
  }

  function patch<K extends keyof PostFormState>(key: K, value: PostFormState[K]) {
    dirtyRef.current = true;
    setForm((current) => ({ ...current, [key]: value }));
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
          <p className={admin.lead}>본문은 HTML 그대로 입력합니다. 저장 후 토스트로 결과를 알려 드립니다.</p>
        </div>
        <div className={admin.actions}>
          <Link href="/admin/posts/" className={admin.btnGhost}>
            목록
          </Link>
          <button
            type="button"
            className={admin.btn}
            disabled={saving}
            onClick={() => void persist()}
          >
            {saving ? "저장 중…" : "저장"}
          </button>
          <button
            type="button"
            className={admin.btnPrimary}
            disabled={saving}
            onClick={() => void persist("published")}
          >
            {saving ? "처리 중…" : "발행"}
          </button>
        </div>
      </header>

      {form.status === "published" && form.slug ? (
        <p className={admin.meta}>
          공개 링크:{" "}
          <Link href={postViewHref(form.slug)} target="_blank" rel="noopener noreferrer">
            글 보기
          </Link>
        </p>
      ) : null}

      {legacyTiptap ? (
        <p className={admin.alert} role="status">
          예전 리치 에디터 글입니다. 본문에 HTML을 넣고 저장하면 새 형식으로 바뀝니다.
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
          <span className={admin.meta}>본문 HTML · 약 {plainLen}자</span>
          <button
            type="button"
            className={admin.btnGhost}
            onClick={() => setPreview((value) => !value)}
            aria-pressed={preview}
          >
            {preview ? "편집" : "미리보기"}
          </button>
        </div>

        {preview ? (
          <div
            className={`${admin.card} ${tiptapStyles.prose} ${styles.preview}`}
            dangerouslySetInnerHTML={{ __html: form.htmlBody || "<p>(비어 있음)</p>" }}
          />
        ) : (
          <textarea
            className={styles.htmlArea}
            rows={22}
            spellCheck={false}
            placeholder="<p>내용을 HTML로 작성하세요.</p>"
            value={form.htmlBody}
            onChange={(event) => patch("htmlBody", event.target.value)}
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
              onChange={(event) => patch("status", event.target.value as PostStatus)}
            >
              <option value="draft">임시 저장</option>
              <option value="published">공개</option>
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
            <label className={admin.field}>
              썸네일 이미지 URL
              <input
                className={admin.input}
                value={form.thumbnail_url}
                onChange={(event) => patch("thumbnail_url", event.target.value)}
              />
            </label>
            <label className={admin.field}>
              이미지 업로드 (URL 자동 입력)
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                className={admin.input}
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (file) void onThumbnailUpload(file);
                }}
              />
            </label>
            <label className={admin.field}>
              발행일
              <input
                className={admin.input}
                type="datetime-local"
                value={toLocalInput(form.published_at)}
                onChange={(event) =>
                  patch(
                    "published_at",
                    event.target.value ? new Date(event.target.value).toISOString() : "",
                  )
                }
              />
            </label>
          </div>
        ) : null}
      </div>

      <p className={admin.meta}>
        GitHub Pages에 반영하려면 저장 후 저장소에 푸시해 Actions 빌드가 돌아가야 합니다.
      </p>
    </div>
  );
}