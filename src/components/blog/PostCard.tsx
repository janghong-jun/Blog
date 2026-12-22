import Link from "next/link";
import { listExcerpt } from "@/lib/content/html";
import { postViewHref } from "@/lib/paths";
import type { PostWithRelations } from "@/types/database";
import { formatDate } from "@/lib/utils/slug";
import styles from "./PostCard.module.scss";

interface PostCardProps {
  post: PostWithRelations;
}

export function PostCard({ post }: PostCardProps) {
  const date = post.published_at ?? post.created_at;
  const excerpt = listExcerpt(post.excerpt, post.content);

  return (
    <li className={styles.item} aria-labelledby={`post-title-${post.id}`}>
      <Link
        href={postViewHref(post.slug)}
        className={styles.postLink}
        aria-labelledby={`post-title-${post.id}`}
      >
        <div className={styles.main}>
          <h2 className={styles.title} id={`post-title-${post.id}`}>
            {post.title}
          </h2>
          {excerpt ? <p className={styles.excerpt}>{excerpt}</p> : null}
          <time className={styles.date} dateTime={date}>
            {formatDate(date)}
          </time>
        </div>
        {post.thumbnail_url ? (
          <div className={styles.thumb} aria-hidden>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={post.thumbnail_url} alt="" loading="lazy" />
          </div>
        ) : null}
      </Link>
      {post.category ? (
        <Link href={`/categories/${post.category.slug}/`} className={styles.pill}>
          {post.category.name}
        </Link>
      ) : null}
    </li>
  );
}