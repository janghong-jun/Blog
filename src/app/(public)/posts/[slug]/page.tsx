import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { PostArticle } from "@/components/blog/PostArticle";
import { postViewAbsoluteUrl, postViewHref } from "@/lib/paths";
import {
  fetchAdjacentPosts,
  fetchPostBySlug,
  fetchPublishedSlugs,
  fetchRelatedPosts,
} from "@/features/posts/queries";
import { listExcerpt } from "@/lib/content/html";
import { siteConfig } from "@/lib/env";
import { slugStaticParams } from "@/lib/static-params";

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

  const url = postViewAbsoluteUrl(post.slug);
  const description = listExcerpt(post.excerpt, post.content) ?? siteConfig.description;
  return {
    title: post.title,
    description,
    openGraph: {
      title: post.title,
      description,
      url,
      images: post.thumbnail_url ? [{ url: post.thumbnail_url }] : undefined,
      type: "article",
      publishedTime: post.published_at ?? undefined,
      modifiedTime: post.updated_at,
    },
    twitter: {
      card: post.thumbnail_url ? "summary_large_image" : "summary",
      title: post.title,
      description,
      images: post.thumbnail_url ? [post.thumbnail_url] : undefined,
    },
    alternates: { canonical: url },
  };
}

export default async function PostDetailPage({ params }: PageProps) {
  const { slug } = await params;
  if (slug === "_") notFound();

  const post = await fetchPostBySlug(slug);
  if (!post) {
    redirect(postViewHref(slug));
  }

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
    description: listExcerpt(post.excerpt, post.content),
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <PostArticle post={post} prev={prev} next={next} related={related} />
    </>
  );
}