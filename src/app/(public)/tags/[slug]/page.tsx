import { TagPostsClient } from "@/components/blog/TagPostsClient";
import { createSupabaseClient } from "@/lib/supabase/client";
import { slugStaticParams } from "@/lib/static-params";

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
    <div>
      <h1>#{slug}</h1>
      <TagPostsClient tagSlug={slug} />
    </div>
  );
}