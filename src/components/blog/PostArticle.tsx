import Link from "next/link";
import { PostBody } from "@/components/blog/PostBody";
import { CommentSection } from "@/components/comments/CommentSection";
import { PostViewTracker } from "@/components/blog/PostViewTracker";
import { postViewHref } from "@/lib/paths";
import type { Post, PostWithRelations } from "@/types/database";
import { formatDate } from "@/lib/utils/slug";
import { IconChevronLeft, IconChevronRight } from "@/components/icons/Icon";
import styles from "@/app/(public)/posts/[slug]/page.module.scss";

interface PostArticleProps {
  post: PostWithRelations;
  prev?: Post | null;
  next?: Post | null;
  related?: PostWithRelations[];
}

export function PostArticle({ post, prev = null, next = null, related = [] }: PostArticleProps) {
  return (
    <article className={styles.article}>
      <PostViewTracker postId={post.id} />
      <header className={styles.header}>
        <div className={styles.headerMain}>
          {post.category ? (
            <Link href={`/categories/${post.category.slug}/`} className={styles.category}>
              {post.category.name}
            </Link>
          ) : null}
          <h1>{post.title}</h1>
          <p className={styles.meta}>
            <time dateTime={post.published_at ?? post.created_at}>
              {formatDate(post.published_at ?? post.created_at)}
            </time>
            {post.updated_at !== post.created_at ? (
              <>
                {" "}
                · 수정 {formatDate(post.updated_at)}
              </>
            ) : null}
            {post.view_count > 0 ? <> · 조회 {post.view_count}</> : null}
          </p>
        </div>
        {post.thumbnail_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img className={styles.hero} src={post.thumbnail_url} alt="" />
        ) : null}
      </header>
      <div className={styles.content}>
        <PostBody content={post.content} />
      </div>
      {post.tags && post.tags.length > 0 ? (
        <ul className={styles.tags} aria-label="태그">
          {post.tags.map((tag) => (
            <li key={tag.id}>
              <Link href={`/tags/${tag.slug}/`}>#{tag.name}</Link>
            </li>
          ))}
        </ul>
      ) : null}
      {(prev || next) && (
        <nav className={styles.adjacent} aria-label="이전·다음 글">
          {prev ? (
            <Link href={postViewHref(prev.slug)} className={styles.prev}>
              <IconChevronLeft size={16} className={styles.adjacentIcon} />
              <span className={styles.adjacentTitle}>{prev.title}</span>
            </Link>
          ) : (
            <span />
          )}
          {next ? (
            <Link href={postViewHref(next.slug)} className={styles.next}>
              <span className={styles.adjacentTitle}>{next.title}</span>
              <IconChevronRight size={16} className={styles.adjacentIcon} />
            </Link>
          ) : null}
        </nav>
      )}
      {related.length > 0 ? (
        <section className={styles.related} aria-labelledby="related-heading">
          <h2 id="related-heading">관련 글</h2>
          <ul>
            {related.map((r) => (
              <li key={r.id}>
                <Link href={postViewHref(r.slug)}>{r.title}</Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      <CommentSection postId={post.id} postSlug={post.slug} />
    </article>
  );
}