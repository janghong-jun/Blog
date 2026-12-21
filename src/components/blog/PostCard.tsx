import Link from "next/link";
import { postViewHref } from "@/lib/paths";
import type { PostWithRelations } from "@/types/database";
import { formatDate } from "@/lib/utils/slug";
import styles from "./PostCard.module.scss";

interface PostCardProps {
  post: PostWithRelations;
}

export function PostCard({ post }: PostCardProps) {
  return (
    <article className={styles.card}>
      {post.thumbnail_url ? (
        <Link href={postViewHref(post.slug)} className={styles.thumb}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={post.thumbnail_url} alt="" loading="lazy" />
        </Link>
      ) : null}
      <div className={styles.body}>
        {post.category ? (
          <Link
            href={`/categories/${post.category.slug}/`}
            className={styles.category}
          >
            {post.category.name}
          </Link>
        ) : null}
        <h2 className={styles.title}>
          <Link href={postViewHref(post.slug)}>{post.title}</Link>
        </h2>
        {post.excerpt ? <p className={styles.excerpt}>{post.excerpt}</p> : null}
        {post.tags && post.tags.length > 0 ? (
          <ul className={styles.tags} aria-label="태그">
            {post.tags.map((tag) => (
              <li key={tag.id}>
                <Link href={`/tags/${tag.slug}/`}>#{tag.name}</Link>
              </li>
            ))}
          </ul>
        ) : null}
        <footer className={styles.meta}>
          <time dateTime={post.published_at ?? post.created_at}>
            {formatDate(post.published_at ?? post.created_at)}
          </time>
          {post.view_count > 0 ? (
            <span aria-label={`조회수 ${post.view_count}`}>
              · 조회 {post.view_count}
            </span>
          ) : null}
        </footer>
      </div>
    </article>
  );
}