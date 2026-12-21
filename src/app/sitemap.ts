import type { MetadataRoute } from "next";
import { fetchPublishedSlugs } from "@/features/posts/queries";
import { fetchCategories } from "@/features/categories/queries";
import { absoluteUrl, postViewAbsoluteUrl } from "@/lib/paths";

export const dynamic = "force-static";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [slugs, categories] = await Promise.all([
    fetchPublishedSlugs(),
    fetchCategories(),
  ]);

  const staticRoutes: MetadataRoute.Sitemap = [
    { url: absoluteUrl("/"), changeFrequency: "weekly", priority: 1 },
    { url: absoluteUrl("/posts/"), changeFrequency: "daily", priority: 0.9 },
    { url: absoluteUrl("/categories/"), changeFrequency: "weekly", priority: 0.7 },
    { url: absoluteUrl("/search/"), changeFrequency: "monthly", priority: 0.5 },
  ];

  const posts: MetadataRoute.Sitemap = slugs.map((slug) => ({
    url: postViewAbsoluteUrl(slug),
    changeFrequency: "weekly",
    priority: 0.8,
  }));

  const categoryRoutes: MetadataRoute.Sitemap = categories.map((c) => ({
    url: absoluteUrl(`/categories/${c.slug}/`),
    changeFrequency: "weekly",
    priority: 0.6,
  }));

  return [...staticRoutes, ...posts, ...categoryRoutes];
}