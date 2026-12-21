import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { TiptapStatic } from "@/components/editor/TiptapStatic";
import { CommentSection } from "@/components/comments/CommentSection";
import { PostViewTracker } from "@/components/blog/PostViewTracker";
import {
  fetchAdjacentPosts,
  fetchPostBySlug,
  fetchPublishedSlugs,
  fetchRelatedPosts,
} from "@/features/posts/queries";
import { formatDate } from "@/lib/utils/slug";
import { absoluteUrl } from "@/lib/paths";
import { siteConfig } from "@/lib/env";
import { slugStaticParams } from "@/lib/static-params";
import styles from "./page.module.scss";

interface PageProps {
  params: Promise<{ slug: string }>;
}

export async function generateStaticParams() {
  const slugs = await fetchPublishedSlugs();
  return slugStaticParams(slugs);
}

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const post = await fetchPostBySlug(slug);
  if (!post) return { title: "글을 찾을 수 없음" };

  const url = absoluteUrl(`/posts/${post.slug}/`);
  return {
    title: post.title,
    description: post.excerpt ?? siteConfig.description,
    openGraph: {
      title: post.title,
      description: post.excerpt ?? undefined,
      url,
      images: post.thumbnail_url ? [{ url: post.thumbnail_url }] : undefined,
      type: "article",
      publishedTime: post.published_at ?? undefined,
      modifiedTime: post.updated_at,
    },
    twitter: {
      card: post.thumbnail_url ? "summary_large_image" : "summary",
      title: post.title,
      description: post.excerpt ?? siteConfig.description,
      images: post.thumbnail_url ? [post.thumbnail_url] : undefined,
    },
    alternates: { canonical: url },
  };
}

export default async function PostDetailPage({ params }: PageProps) {
  const { slug } = await params;
  const post = await fetchPostBySlug(slug);
  if (!post) notFound();

  const [{ prev, next }, related] = await Promise.all([
    fetchAdjacentPosts(slug),
    fetchRelatedPosts(post.id, post.category_id, 3),
  ]);

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: post.title,
    datePublished: post.published_at,
    dateModified: post.updated_at,
    image: post.thumbnail_url,
    description: post.excerpt,
  };

  return (
    <article className={styles.article}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <PostViewTracker postId={post.id} />
      <header className={styles.header}>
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
        {post.thumbnail_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            className={styles.hero}
            src={post.thumbnail_url}
            alt=""
          />
        ) : null}
      </header>
      <div className={styles.content}>
        <TiptapStatic content={post.content} />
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
      <nav className={styles.adjacent} aria-label="이전·다음 글">
        {prev ? (
          <Link href={`/posts/${prev.slug}/`} className={styles.prev}>
            ← {prev.title}
          </Link>
        ) : (
          <span />
        )}
        {next ? (
          <Link href={`/posts/${next.slug}/`} className={styles.next}>
            {next.title} →
          </Link>
        ) : null}
      </nav>
      {related.length > 0 ? (
        <section className={styles.related} aria-labelledby="related-heading">
          <h2 id="related-heading">관련 글</h2>
          <ul>
            {related.map((r) => (
              <li key={r.id}>
                <Link href={`/posts/${r.slug}/`}>{r.title}</Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      <CommentSection postId={post.id} postSlug={post.slug} />
    </article>
  );
}