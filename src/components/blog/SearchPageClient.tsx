"use client";

import { useState } from "react";
import Link from "next/link";
import { postViewHref } from "@/lib/paths";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import type { Post } from "@/types/database";
import { formatDate } from "@/lib/utils/slug";
import styles from "./SearchPageClient.module.scss";

export function SearchPageClient() {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Post[]>([]);
  const [searched, setSearched] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSearch(event: React.FormEvent) {
    event.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) {
      setError("검색어를 입력해 주세요.");
      setSearched(false);
      setResults([]);
      return;
    }

    const client = getSupabaseBrowserClient();
    if (!client) {
      setError("Supabase가 연결되지 않았습니다.");
      return;
    }
    setLoading(true);
    setError(null);
    const { data, error: searchError } = await client.rpc("search_posts", {
      p_query: trimmed,
      p_limit: 30,
      p_offset: 0,
    });
    if (searchError) setError(searchError.message);
    setResults((data ?? []) as Post[]);
    setSearched(true);
    setLoading(false);
  }

  return (
    <div className={styles.wrap}>
      <form onSubmit={handleSearch} className={styles.form} role="search">
        <input
          type="search"
          className={styles.input}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="제목·본문·태그에서 검색"
          aria-label="검색어"
          autoComplete="off"
        />
        <button type="submit" className={styles.submit} disabled={loading}>
          {loading ? "검색 중…" : "검색"}
        </button>
      </form>
      {error ? (
        <p className={styles.error} role="alert">
          {error}
        </p>
      ) : null}
      {searched && results.length === 0 && !error ? (
        <p className={styles.empty} role="status">
          「{query.trim()}」에 맞는 글이 없습니다.
        </p>
      ) : null}
      <ul className={styles.results}>
        {results.map((post) => (
          <li key={post.id}>
            <Link href={postViewHref(post.slug)}>{post.title}</Link>
            {post.excerpt ? <p>{post.excerpt}</p> : null}
            <time dateTime={post.published_at ?? undefined}>{formatDate(post.published_at)}</time>
          </li>
        ))}
      </ul>
    </div>
  );
}