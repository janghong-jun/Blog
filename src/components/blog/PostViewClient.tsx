"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { PostArticle } from "@/components/blog/PostArticle";
import { notifyRouteTitleUpdated } from "@/components/layout/RouteFocusManager";
import { fetchPublishedPostBySlugClient } from "@/features/posts/client-queries";
import { siteConfig } from "@/lib/env";
import type { PostWithRelations } from "@/types/database";
import styles from "./PostViewClient.module.scss";

export function PostViewClient() {
  const searchParams = useSearchParams();
  const slug = searchParams.get("slug")?.trim() ?? "";
  const [post, setPost] = useState<PostWithRelations | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    const setPageTitle = (title: string) => {
      document.title = `${title} · ${siteConfig.name}`;
      notifyRouteTitleUpdated();
    };

    if (!slug) {
      setPost(null);
      setError("글 주소(slug)가 없습니다.");
      setPageTitle("글을 표시할 수 없음");
      setLoading(false);
      return;
    }
    if (slug === "_") {
      setPost(null);
      setError("표시할 글이 없습니다.");
      setPageTitle("글을 표시할 수 없음");
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    document.title = `글 보기 · ${siteConfig.name}`;
    void fetchPublishedPostBySlugClient(slug).then((data) => {
      if (cancelled) return;
      if (!data) {
        setPost(null);
        setError(
          "게시된 글을 찾지 못했습니다. 게시 상태인지 확인하거나 slug가 맞는지 봐 주세요.",
        );
        setPageTitle("글을 표시할 수 없음");
      } else {
        setPost(data);
        setPageTitle(data.title);
      }
      setLoading(false);
    });

    return () => {
      cancelled = true;
    };
  }, [slug]);

  if (loading) {
    return (
      <p className={styles.muted} role="status" aria-live="polite">
        글을 불러오는 중…
      </p>
    );
  }

  if (error || !post) {
    return (
      <div className={styles.errorBox}>
        <h1>글을 표시할 수 없음</h1>
        <p role="alert">{error}</p>
        <p>
          <Link href="/posts/">글 목록</Link>
        </p>
        {slug ? (
          <p className={styles.slugHint}>
            slug: <code>{slug}</code>
          </p>
        ) : null}
      </div>
    );
  }

  return <PostArticle post={post} />;
}
