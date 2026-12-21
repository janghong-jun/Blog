import { notFound } from "next/navigation";
import {
  fetchCategories,
  fetchCategoryBySlug,
} from "@/features/categories/queries";
import { CategoryPostsClient } from "@/components/blog/CategoryPostsClient";
import { slugStaticParams } from "@/lib/static-params";
import styles from "./page.module.scss";

interface PageProps {
  params: Promise<{ slug: string }>;
}

export async function generateStaticParams() {
  const categories = await fetchCategories();
  return slugStaticParams(categories.map((c) => c.slug));
}

export async function generateMetadata({ params }: PageProps) {
  const { slug } = await params;
  const category = await fetchCategoryBySlug(slug);
  if (!category) return { title: "카테고리" };
  return { title: category.name, description: category.description ?? undefined };
}

export default async function CategoryPage({ params }: PageProps) {
  const { slug } = await params;
  const category = await fetchCategoryBySlug(slug);
  if (!category) notFound();

  return (
    <div className={styles.page}>
      <h1 className={styles.title}>{category.name}</h1>
      {category.description ? (
        <p className={styles.lead}>{category.description}</p>
      ) : null}
      <CategoryPostsClient categoryId={category.id} />
    </div>
  );
}