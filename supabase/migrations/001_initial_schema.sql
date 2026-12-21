-- Personal Blog & CMS — initial schema
-- Run in Supabase SQL Editor or via CLI
-- ⚠️ 한 번만 실행하세요. "relation already exists" 오류가 나면 이미 적용된 것입니다 → 002부터 실행하세요.

CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;

-- ---------------------------------------------------------------------------
-- Profiles (extends auth.users)
-- ---------------------------------------------------------------------------
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users (id) ON DELETE CASCADE,
  display_name TEXT,
  avatar_url TEXT,
  is_admin BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, display_name, avatar_url)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'display_name', NEW.email),
    NEW.raw_user_meta_data->>'avatar_url'
  );
  RETURN NEW;
END;
$$;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

-- ---------------------------------------------------------------------------
-- Categories
-- ---------------------------------------------------------------------------
CREATE TABLE public.categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  description TEXT,
  sort_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ---------------------------------------------------------------------------
-- Tags
-- ---------------------------------------------------------------------------
CREATE TABLE public.tags (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ---------------------------------------------------------------------------
-- Posts
-- ---------------------------------------------------------------------------
CREATE TYPE public.post_status AS ENUM ('draft', 'published', 'private');

CREATE TABLE public.posts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  excerpt TEXT,
  content JSONB NOT NULL DEFAULT '{}',
  thumbnail_url TEXT,
  category_id UUID REFERENCES public.categories (id) ON DELETE SET NULL,
  status public.post_status NOT NULL DEFAULT 'draft',
  published_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  view_count INT NOT NULL DEFAULT 0,
  is_featured BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE INDEX posts_status_published_at_idx ON public.posts (status, published_at DESC);
CREATE INDEX posts_category_id_idx ON public.posts (category_id);
CREATE INDEX posts_slug_idx ON public.posts (slug);

CREATE OR REPLACE FUNCTION public.set_posts_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

CREATE TRIGGER posts_updated_at
  BEFORE UPDATE ON public.posts
  FOR EACH ROW
  EXECUTE FUNCTION public.set_posts_updated_at();

-- Full-text search (Korean/English simple config; adjust as needed)
ALTER TABLE public.posts ADD COLUMN IF NOT EXISTS search_vector tsvector
  GENERATED ALWAYS AS (
    setweight(to_tsvector('simple', coalesce(title, '')), 'A') ||
    setweight(to_tsvector('simple', coalesce(excerpt, '')), 'B')
  ) STORED;

CREATE INDEX posts_search_idx ON public.posts USING GIN (search_vector);

-- ---------------------------------------------------------------------------
-- Post tags
-- ---------------------------------------------------------------------------
CREATE TABLE public.post_tags (
  post_id UUID NOT NULL REFERENCES public.posts (id) ON DELETE CASCADE,
  tag_id UUID NOT NULL REFERENCES public.tags (id) ON DELETE CASCADE,
  PRIMARY KEY (post_id, tag_id)
);

-- ---------------------------------------------------------------------------
-- Comments (password_hash never exposed via public view)
-- ---------------------------------------------------------------------------
CREATE TYPE public.comment_status AS ENUM (
  'pending',
  'approved',
  'hidden',
  'deleted',
  'rejected'
);

CREATE TABLE public.comments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id UUID NOT NULL REFERENCES public.posts (id) ON DELETE CASCADE,
  parent_id UUID REFERENCES public.comments (id) ON DELETE CASCADE,
  nickname TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  content TEXT NOT NULL,
  is_admin BOOLEAN NOT NULL DEFAULT FALSE,
  status public.comment_status NOT NULL DEFAULT 'pending',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX comments_post_id_idx ON public.comments (post_id, created_at);
CREATE INDEX comments_status_idx ON public.comments (status);

CREATE OR REPLACE FUNCTION public.comments_set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

CREATE TRIGGER comments_updated_at
  BEFORE UPDATE ON public.comments
  FOR EACH ROW
  EXECUTE FUNCTION public.comments_set_updated_at();

CREATE OR REPLACE VIEW public.comments_public AS
SELECT
  id,
  post_id,
  parent_id,
  nickname,
  content,
  is_admin,
  status,
  created_at,
  updated_at
FROM public.comments
WHERE status = 'approved';

-- ---------------------------------------------------------------------------
-- Comment reports
-- ---------------------------------------------------------------------------
CREATE TABLE public.comment_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  comment_id UUID NOT NULL REFERENCES public.comments (id) ON DELETE CASCADE,
  reason TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ---------------------------------------------------------------------------
-- Storage bucket (run separately or via dashboard): blog-media, public read
-- ---------------------------------------------------------------------------

-- Seed default categories
INSERT INTO public.categories (name, slug, description, sort_order) VALUES
  ('Development', 'development', '개발 기록', 1),
  ('UI & Markup', 'ui-markup', 'UI와 마크업', 2),
  ('AI & Tools', 'ai-tools', 'AI와 도구', 3),
  ('Project', 'project', '프로젝트', 4),
  ('Daily', 'daily', '일상', 5),
  ('Archive', 'archive', '아카이브', 6)
ON CONFLICT (slug) DO NOTHING;