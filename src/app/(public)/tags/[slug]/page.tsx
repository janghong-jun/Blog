import { TagPostsClient } from "@/components/blog/TagPostsClient";
import { createSupabaseClient } from "@/lib/supabase/client";

interface PageProps {
  params: Promise<{ slug: string }>;
}

export async function generateStaticParams() {
  const client = createSupabaseClient();
  if (!client) return [];
  const { data } = await client.from("tags").select("slug");
  const slugs = (data ?? []).map((t) => t.slug);
  if (slugs.length === 0) return [{ slug: "_" }];
  return slugs.map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: PageProps) {
  const { slug } = await params;
  return { title: `#${slug}` };
}

export default async function TagPage({ params }: PageProps) {
  const { slug } = await params;
  return (
    <div>
      <h1>#{slug}</h1>
      <TagPostsClient tagSlug={slug} />
    </div>
  );
}