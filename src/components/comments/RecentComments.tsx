"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { postViewHref } from "@/lib/paths";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { commentAuthorLabel } from "@/lib/utils/comment-display";
import { formatDateTime } from "@/lib/utils/slug";
import styles from "./RecentComments.module.scss";

interface RecentRow {
  id: string;
  content: string;
  nickname: string;
  is_admin: boolean;
  created_at: string;
  post_id: string;
  post_slug?: string;
  post_title?: string;
}

export function RecentComments() {
  const [rows, setRows] = useState<RecentRow[]>([]);

  useEffect(() => {
    const client = getSupabaseBrowserClient();
    if (!client) return;

    (async () => {
      const { data: comments } = await client
        .from("comments_public")
        .select("id, content, nickname, is_admin, created_at, post_id")
        .order("created_at", { ascending: false })
        .limit(5);

      if (!comments?.length) return;

      const postIds = [...new Set(comments.map((c) => c.post_id))];
      const { data: posts } = await client
        .from("posts")
        .select("id, slug, title")
        .in("id", postIds);

      const postMap = new Map((posts ?? []).map((p) => [p.id, p]));

      setRows(
        comments.map((c) => {
          const post = postMap.get(c.post_id);
          return {
            ...c,
            post_slug: post?.slug,
            post_title: post?.title,
          };
        }),
      );
    })();
  }, []);

  if (rows.length === 0) return null;

  return (
    <section className={styles.wrap} aria-labelledby="recent-comments-heading">
      <h2 id="recent-comments-heading">최근 댓글</h2>
      <ul>
        {rows.map((row) => (
          <li key={row.id}>
            <p className={styles.excerpt}>
              <strong>{commentAuthorLabel(row)}</strong> · {row.content.slice(0, 80)}
              {row.content.length > 80 ? "…" : ""}
            </p>
            <p className={styles.meta}>
              {row.post_slug ? (
                <Link href={postViewHref(row.post_slug ?? "")}>
                  {row.post_title ?? "글 보기"}
                </Link>
              ) : null}
              <time dateTime={row.created_at}>{formatDateTime(row.created_at)}</time>
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
}