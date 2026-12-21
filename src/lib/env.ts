function clean(value: string | undefined): string | undefined {
  const trimmed = value?.trim();
  return trimmed ? trimmed : undefined;
}

export const siteConfig = {
  name: clean(process.env.NEXT_PUBLIC_SITE_NAME) ?? "Personal Blog",
  description:
    clean(process.env.NEXT_PUBLIC_SITE_DESCRIPTION) ??
    "프론트엔드 개발 기록을 남기는 개인 기술 블로그",
  url: clean(process.env.NEXT_PUBLIC_SITE_URL) ?? "http://localhost:3000",
  basePath: clean(process.env.NEXT_PUBLIC_BASE_PATH) ?? "",
};

export function supabaseUrl(): string | undefined {
  return (
    clean(process.env.NEXT_PUBLIC_SUPABASE_URL) ?? clean(process.env.SUPABASE_URL)
  );
}

export function supabaseAnonKey(): string | undefined {
  return (
    clean(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) ??
    clean(process.env.SUPABASE_ANON_KEY)
  );
}

export function isSupabaseConfigured(): boolean {
  return Boolean(supabaseUrl() && supabaseAnonKey());
}