"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { postViewHref } from "@/lib/paths";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import type { Category, Post } from "@/types/database";
import { formatDate } from "@/lib/utils/slug";
import styles from "./SearchPageClient.module.scss";

export function SearchPageClient() {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const [tag, setTag] = useState("");
  const [categories, setCategories] = useState<Category[]>([]);
  const [results, setResults] = useState<Post[]>([]);
  const [searched, setSearched] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const client = getSupabaseBrowserClient();
    if (!client) return;
    client
      .from("categories")
      .select("*")
      .order("sort_order")
      .then(({ data }) => setCategories((data ?? []) as Category[]));
  }, []);

  async function handleSearch(event: React.FormEvent) {
    event.preventDefault();
    const client = getSupabaseBrowserClient();
    if (!client) {
      setError("Supabase가 연결되지 않았습니다.");
      return;
    }
    setLoading(true);
    setError(null);
    const { data, error: searchError } = await client.rpc("search_posts", {
      p_query: query.trim(),
      p_category_slug: category || null,
      p_tag_slug: tag.trim() || null,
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
        <label>
          <span className="visually-hidden">검색어</span>
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="제목, 본문, 태그"
          />
        </label>
        <label>
          <span>카테고리</span>
          <select value={category} onChange={(event) => setCategory(event.target.value)}>
            <option value="">전체</option>
            {categories.map((item) => (
              <option key={item.id} value={item.slug}>
                {item.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span>태그 slug</span>
          <input
            value={tag}
            onChange={(event) => setTag(event.target.value)}
            placeholder="선택"
          />
        </label>
        <button type="submit" disabled={loading}>
          {loading ? "검색 중…" : "검색"}
        </button>
      </form>
      {error ? <p role="alert">{error}</p> : null}
      {searched && results.length === 0 && !error ? (
        <p role="status">결과가 없습니다.</p>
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
