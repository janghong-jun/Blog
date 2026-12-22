import { createClient } from "@supabase/supabase-js";
import { writeFileSync, mkdirSync, existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

function loadOptionalEnvFile(fileName) {
  const full = join(root, fileName);
  if (!existsSync(full)) return;
  const text = readFileSync(full, "utf8");
  for (const line of text.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq <= 0) continue;
    const key = trimmed.slice(0, eq).trim();
    const value = trimmed.slice(eq + 1).trim();
    if (key && process.env[key] === undefined) process.env[key] = value;
  }
}

loadOptionalEnvFile(".env.local");
loadOptionalEnvFile(".env local");
const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? process.env.SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? process.env.SUPABASE_ANON_KEY;
const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");
const basePath = (process.env.NEXT_PUBLIC_BASE_PATH ?? "").replace(/\/$/, "");
const siteName = (process.env.NEXT_PUBLIC_SITE_NAME ?? "Dev Log").trim() || "Dev Log";
const siteDescription =
  (process.env.NEXT_PUBLIC_SITE_DESCRIPTION ?? "개발 로그").trim();

function abs(path) {
  return `${siteUrl}${basePath}${path}`;
}

mkdirSync(join(root, "public"), { recursive: true });

if (!url || !key) {
  const placeholder = `<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0"><channel><title>Blog</title><link>${abs("/")}</link><description>Supabase not configured at build time</description></channel></rss>\n`;
  writeFileSync(join(root, "public", "feed.xml"), placeholder);
  console.warn("generate-feed: skipped (no Supabase env)");
  process.exit(0);
}

const supabase = createClient(url, key);
const { data: posts } = await supabase
  .from("posts")
  .select("title, slug, excerpt, published_at, updated_at")
  .eq("status", "published")
  .order("published_at", { ascending: false })
  .limit(30);

const items = (posts ?? [])
  .map((post) => {
    const link = abs(`/posts/${post.slug}/`);
    const pub = post.published_at ?? post.updated_at;
    return `<item><title><![CDATA[${post.title}]]></title><link>${link}</link><guid>${link}</guid><pubDate>${new Date(pub).toUTCString()}</pubDate><description><![CDATA[${post.excerpt ?? ""}]]></description></item>`;
  })
  .join("");

const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
<channel>
<title>${siteName}</title>
<link>${abs("/")}</link>
<description>${siteDescription}</description>
${items}
</channel>
</rss>
`;

mkdirSync(join(root, "public"), { recursive: true });
writeFileSync(join(root, "public", "feed.xml"), xml);
console.log("generate-feed: wrote public/feed.xml");