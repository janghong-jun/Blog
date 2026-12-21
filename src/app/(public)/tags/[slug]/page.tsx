import { TagPostsClient } from "@/components/blog/TagPostsClient";
import { createSupabaseClient } from "@/lib/supabase/client";
import { slugStaticParams } from "@/lib/static-params";
import styles from "./page.module.scss";

interface PageProps {
  params: Promise<{ slug: string }>;
}

export async function generateStaticParams() {
  const client = createSupabaseClient();
  if (!client) return slugStaticParams([]);
  const { data } = await client.from("tags").select("slug");
  return slugStaticParams((data ?? []).map((t) => t.slug));
}

export async function generateMetadata({ params }: PageProps) {
  const { slug } = await params;
  return { title: `#${slug}` };
}

export default async function TagPage({ params }: PageProps) {
  const { slug } = await params;
  return (
    <div className={styles.page}>
      <h1 className={styles.title}>#{slug}</h1>
      <p className={styles.lead}>이 태그가 붙은 글입니다.</p>
      <TagPostsClient tagSlug={slug} />
    </div>
  );
}