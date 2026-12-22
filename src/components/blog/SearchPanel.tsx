"use client";

import { useEffect, useId, useRef, useState, type RefObject } from "react";
import Link from "next/link";
import { listExcerpt } from "@/lib/content/html";
import { postViewHref } from "@/lib/paths";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import type { Post } from "@/types/database";
import { formatDate } from "@/lib/utils/slug";
import { EmptyState } from "@/components/ui/EmptyState";
import styles from "./SearchPanel.module.scss";

interface SearchPanelProps {
  autoFocus?: boolean;
  inputRef?: RefObject<HTMLInputElement | null>;
  onResultNavigate?: () => void;
  compactEmpty?: boolean;
}

export function SearchPanel({
  autoFocus = false,
  inputRef: inputRefProp,
  onResultNavigate,
  compactEmpty = false,
}: SearchPanelProps) {
  const inputId = useId();
  const statusId = useId();
  const localInputRef = useRef<HTMLInputElement>(null);
  const inputRef = inputRefProp ?? localInputRef;
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Post[]>([]);
  const [searched, setSearched] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (autoFocus) inputRef.current?.focus();
  }, [autoFocus, inputRef]);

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

  let liveStatus = "";
  if (loading) liveStatus = "검색 중입니다.";
  else if (searched && !error) {
    liveStatus =
      results.length === 0
        ? `「${query.trim()}」에 맞는 글이 없습니다.`
        : `검색 결과 ${results.length}건`;
  }

  return (
    <div className={styles.wrap}>
      <form
        onSubmit={handleSearch}
        className={styles.form}
        role="search"
        aria-describedby={statusId}
        aria-busy={loading || undefined}
      >
        <label className="visually-hidden" htmlFor={inputId}>
          검색어
        </label>
        <input
          ref={inputRef}
          id={inputId}
          type="search"
          name="q"
          className={styles.input}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="제목·본문·태그에서 검색"
          autoComplete="off"
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${statusId} ${statusId}-err` : statusId}
        />
        <button type="submit" className={styles.submit} disabled={loading}>
          {loading ? "검색 중…" : "검색"}
        </button>
      </form>

      <div id={statusId} className="visually-hidden" aria-live="polite" aria-atomic="true">
        {liveStatus}
      </div>

      {error ? (
        <p id={`${statusId}-err`} className={styles.error} role="alert">
          {error}
        </p>
      ) : null}
      {searched && results.length === 0 && !error ? (
        <EmptyState
          message={`「${query.trim()}」에 맞는 글이 없습니다.`}
          icon="search"
          compact={compactEmpty}
        />
      ) : null}

      {results.length > 0 ? (
        <ul className={styles.results} aria-label={`검색 결과 ${results.length}건`}>
          {results.map((post) => {
            const excerpt = listExcerpt(post.excerpt, post.content);
            return (
              <li key={post.id}>
                <Link href={postViewHref(post.slug)} onClick={() => onResultNavigate?.()}>
                  {post.title}
                </Link>
                {excerpt ? <p>{excerpt}</p> : null}
                <time dateTime={post.published_at ?? undefined}>{formatDate(post.published_at)}</time>
              </li>
            );
          })}
        </ul>
      ) : null}
    </div>
  );
}