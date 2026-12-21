  -- Hardening: admin flag, comment privacy/spam, body+tag search, report RPC
  -- Run after 001–003. Safe to re-run most statements.

  CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;

  -- ---------------------------------------------------------------------------
  -- Posts: featured flag
  -- ---------------------------------------------------------------------------
  ALTER TABLE public.posts
    ADD COLUMN IF NOT EXISTS is_featured BOOLEAN NOT NULL DEFAULT FALSE;

  CREATE INDEX IF NOT EXISTS posts_featured_idx
    ON public.posts (is_featured, published_at DESC)
    WHERE is_featured = TRUE AND status = 'published';

  -- ---------------------------------------------------------------------------
  -- Comments: private flag
  -- ---------------------------------------------------------------------------
  ALTER TABLE public.comments
    ADD COLUMN IF NOT EXISTS is_private BOOLEAN NOT NULL DEFAULT FALSE;

  -- ---------------------------------------------------------------------------
  -- Plain text from Tiptap JSON (immutable for generated column)
  -- ---------------------------------------------------------------------------
  CREATE OR REPLACE FUNCTION public.tiptap_plain_text(doc JSONB)
  RETURNS TEXT
  LANGUAGE plpgsql
  IMMUTABLE
  AS $$
  DECLARE
    result TEXT;
  BEGIN
    IF doc IS NULL THEN
      RETURN '';
    END IF;
    SELECT string_agg(elem #>> '{}', ' ')
      INTO result
    FROM jsonb_path_query(doc, 'strict $.**.text') AS elem;
    RETURN COALESCE(result, '');
  EXCEPTION
    WHEN OTHERS THEN
      RETURN '';
  END;
  $$;

  -- Rebuild search vector to include body text
  DROP INDEX IF EXISTS public.posts_search_idx;
  ALTER TABLE public.posts DROP COLUMN IF EXISTS search_vector;
  ALTER TABLE public.posts
    ADD COLUMN search_vector tsvector
    GENERATED ALWAYS AS (
      setweight(to_tsvector('simple', coalesce(title, '')), 'A') ||
      setweight(to_tsvector('simple', coalesce(excerpt, '')), 'B') ||
      setweight(to_tsvector('simple', coalesce(public.tiptap_plain_text(content), '')), 'C')
    ) STORED;
  CREATE INDEX posts_search_idx ON public.posts USING GIN (search_vector);

  -- ---------------------------------------------------------------------------
  -- Profiles: authenticated users must not grant themselves is_admin
  -- ---------------------------------------------------------------------------
  REVOKE UPDATE ON public.profiles FROM authenticated;
  GRANT UPDATE (display_name, avatar_url) ON public.profiles TO authenticated;

  CREATE OR REPLACE FUNCTION public.prevent_admin_flag_change()
  RETURNS TRIGGER
  LANGUAGE plpgsql
  AS $$
  BEGIN
    IF NEW.is_admin IS DISTINCT FROM OLD.is_admin THEN
      IF current_user NOT IN ('postgres', 'supabase_admin') AND NOT public.is_admin() THEN
        RAISE EXCEPTION 'cannot change admin flag';
      END IF;
    END IF;
    RETURN NEW;
  END;
  $$;

  DROP TRIGGER IF EXISTS profiles_prevent_admin_flag ON public.profiles;
  CREATE TRIGGER profiles_prevent_admin_flag
    BEFORE UPDATE ON public.profiles
    FOR EACH ROW
    EXECUTE FUNCTION public.prevent_admin_flag_change();

  -- ---------------------------------------------------------------------------
  -- Comments table: anon must not read password_hash
  -- ---------------------------------------------------------------------------
  REVOKE ALL ON TABLE public.comments FROM anon;
  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.comments TO authenticated;

  DROP VIEW IF EXISTS public.comments_public;
  CREATE VIEW public.comments_public AS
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
  WHERE status = 'approved'
    AND is_private = FALSE;

  GRANT SELECT ON public.comments_public TO anon, authenticated;

  -- ---------------------------------------------------------------------------
  -- Comment reports: insert only through RPC
  -- ---------------------------------------------------------------------------
  REVOKE INSERT ON TABLE public.comment_reports FROM anon, authenticated;

  CREATE OR REPLACE FUNCTION public.report_comment(
    p_comment_id UUID,
    p_reason TEXT
  )
  RETURNS UUID
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path = public
  AS $$
  DECLARE
    v_id UUID;
    v_status public.comment_status;
  BEGIN
    IF length(trim(p_reason)) < 2 OR length(p_reason) > 500 THEN
      RAISE EXCEPTION 'invalid reason';
    END IF;

    SELECT status INTO v_status
    FROM public.comments
    WHERE id = p_comment_id;

    IF v_status IS DISTINCT FROM 'approved' THEN
      RAISE EXCEPTION 'comment not found';
    END IF;

    INSERT INTO public.comment_reports (comment_id, reason)
    VALUES (p_comment_id, trim(p_reason))
    RETURNING id INTO v_id;

    RETURN v_id;
  END;
  $$;

  REVOKE ALL ON FUNCTION public.report_comment(UUID, TEXT) FROM PUBLIC;
  GRANT EXECUTE ON FUNCTION public.report_comment(UUID, TEXT) TO anon, authenticated;

  -- ---------------------------------------------------------------------------
  -- Guest comment RPC (rate limit, slug/id resolve, pgcrypto)
  -- ---------------------------------------------------------------------------
  DO $drop_guest_comment$
  DECLARE
    r RECORD;
  BEGIN
    FOR r IN
      SELECT pg_get_function_identity_arguments(p.oid) AS args
      FROM pg_proc p
      JOIN pg_namespace n ON n.oid = p.pronamespace
      WHERE n.nspname = 'public' AND p.proname = 'create_guest_comment'
    LOOP
      EXECUTE format('DROP FUNCTION public.create_guest_comment(%s)', r.args);
    END LOOP;
  END $drop_guest_comment$;

  DROP FUNCTION IF EXISTS public.post_allows_guest_comments(UUID);

  CREATE OR REPLACE FUNCTION public.create_guest_comment(
    p_post_id UUID,
    p_parent_id UUID,
    p_nickname TEXT,
    p_password TEXT,
    p_content TEXT,
    p_is_private BOOLEAN DEFAULT FALSE,
    p_post_slug TEXT DEFAULT NULL
  )
  RETURNS UUID
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path = public
  AS $$
  DECLARE
    v_id UUID;
    v_post_id UUID;
    v_status public.post_status;
    v_parent_post UUID;
    v_parent_status public.comment_status;
  BEGIN
    PERFORM set_config('row_security', 'off', true);

    IF p_post_slug IS NOT NULL AND btrim(p_post_slug) <> '' THEN
      SELECT id, status INTO v_post_id, v_status
      FROM public.posts
      WHERE slug = btrim(p_post_slug);
    ELSE
      SELECT id, status INTO v_post_id, v_status
      FROM public.posts
      WHERE id = p_post_id;
    END IF;

    IF v_post_id IS NULL THEN
      RAISE EXCEPTION 'post not found';
    END IF;
    IF v_status IS DISTINCT FROM 'published' THEN
      RAISE EXCEPTION 'post not published';
    END IF;

    IF length(trim(p_nickname)) < 2 OR length(trim(p_nickname)) > 30 THEN
      RAISE EXCEPTION 'invalid nickname';
    END IF;
    IF length(p_password) < 4 OR length(p_password) > 72 THEN
      RAISE EXCEPTION 'invalid password';
    END IF;
    IF length(trim(p_content)) < 1 OR length(p_content) > 5000 THEN
      RAISE EXCEPTION 'invalid content';
    END IF;

    IF p_parent_id IS NOT NULL THEN
      SELECT post_id, status INTO v_parent_post, v_parent_status
      FROM public.comments
      WHERE id = p_parent_id;
      IF v_parent_post IS DISTINCT FROM v_post_id OR v_parent_status IS DISTINCT FROM 'approved' THEN
        RAISE EXCEPTION 'invalid parent';
      END IF;
    END IF;

    IF (
      SELECT count(*) FROM public.comments
      WHERE post_id = v_post_id
        AND created_at > now() - interval '1 minute'
        AND status <> 'deleted'
    ) >= 8 THEN
      RAISE EXCEPTION 'rate limited';
    END IF;

    IF EXISTS (
      SELECT 1 FROM public.comments
      WHERE post_id = v_post_id
        AND nickname = trim(p_nickname)
        AND created_at > now() - interval '30 seconds'
        AND status <> 'deleted'
    ) THEN
      RAISE EXCEPTION 'rate limited';
    END IF;

    IF EXISTS (
      SELECT 1 FROM public.comments
      WHERE post_id = v_post_id
        AND content = trim(p_content)
        AND created_at > now() - interval '1 day'
        AND status <> 'deleted'
    ) THEN
      RAISE EXCEPTION 'duplicate comment';
    END IF;

    INSERT INTO public.comments (
      post_id, parent_id, nickname, password_hash, content, status, is_private
    )
    VALUES (
      v_post_id,
      p_parent_id,
      trim(p_nickname),
      extensions.crypt(p_password, extensions.gen_salt('bf')),
      trim(p_content),
      'approved',
      COALESCE(p_is_private, FALSE)
    )
    RETURNING id INTO v_id;

    RETURN v_id;
  END;
  $$;

  CREATE OR REPLACE FUNCTION public.update_guest_comment(
    p_comment_id UUID,
    p_password TEXT,
    p_content TEXT
  )
  RETURNS BOOLEAN
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path = public
  SET row_security = off
  AS $$
  DECLARE
    v_count INT;
  BEGIN
    IF length(trim(p_content)) < 1 OR length(p_content) > 5000 THEN
      RAISE EXCEPTION 'invalid content';
    END IF;

    UPDATE public.comments
    SET content = trim(p_content), updated_at = now()
    WHERE id = p_comment_id
      AND is_admin = FALSE
      AND status IN ('approved', 'pending')
      AND password_hash = extensions.crypt(p_password, password_hash);

    GET DIAGNOSTICS v_count = ROW_COUNT;
    RETURN v_count > 0;
  END;
  $$;

  REVOKE EXECUTE ON FUNCTION public.delete_guest_comment(UUID, TEXT) FROM anon;
  GRANT EXECUTE ON FUNCTION public.delete_guest_comment(UUID, TEXT) TO authenticated;

  REVOKE ALL ON FUNCTION public.create_guest_comment(
    UUID, UUID, TEXT, TEXT, TEXT, BOOLEAN, TEXT
  ) FROM PUBLIC;
  GRANT EXECUTE ON FUNCTION public.create_guest_comment(
    UUID, UUID, TEXT, TEXT, TEXT, BOOLEAN, TEXT
  ) TO anon, authenticated;

  CREATE OR REPLACE FUNCTION public.create_admin_comment(
    p_post_id UUID,
    p_parent_id UUID,
    p_content TEXT
  )
  RETURNS UUID
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path = public
  AS $$
  DECLARE
    v_id UUID;
    v_name TEXT;
  BEGIN
    IF NOT public.is_admin() THEN
      RAISE EXCEPTION 'not admin';
    END IF;
    IF length(trim(p_content)) < 1 OR length(p_content) > 5000 THEN
      RAISE EXCEPTION 'invalid content';
    END IF;

    SELECT COALESCE(display_name, '관리자') INTO v_name
    FROM public.profiles
    WHERE id = auth.uid();

    INSERT INTO public.comments (
      post_id, parent_id, nickname, password_hash, content, status, is_admin, is_private
    )
    VALUES (
      p_post_id,
      p_parent_id,
      COALESCE(v_name, '관리자'),
      extensions.crypt(gen_random_uuid()::text, extensions.gen_salt('bf')),
      trim(p_content),
      'approved',
      TRUE,
      FALSE
    )
    RETURNING id INTO v_id;

    RETURN v_id;
  END;
  $$;

  REVOKE ALL ON FUNCTION public.create_admin_comment(UUID, UUID, TEXT) FROM PUBLIC;
  GRANT EXECUTE ON FUNCTION public.create_admin_comment(UUID, UUID, TEXT) TO authenticated;

  -- ---------------------------------------------------------------------------
  -- Search: title, excerpt, body, tags
  -- ---------------------------------------------------------------------------
  DROP FUNCTION IF EXISTS public.search_posts(TEXT, TEXT, INT, INT);

  CREATE OR REPLACE FUNCTION public.search_posts(
    p_query TEXT,
    p_category_slug TEXT DEFAULT NULL,
    p_tag_slug TEXT DEFAULT NULL,
    p_limit INT DEFAULT 20,
    p_offset INT DEFAULT 0
  )
  RETURNS SETOF public.posts
  LANGUAGE sql
  STABLE
  SECURITY DEFINER
  SET search_path = public
  AS $$
    SELECT p.*
    FROM public.posts p
    LEFT JOIN public.categories c ON c.id = p.category_id
    WHERE p.status = 'published'
      AND (
        p_query IS NULL OR trim(p_query) = ''
        OR p.search_vector @@ plainto_tsquery('simple', p_query)
        OR p.title ILIKE '%' || p_query || '%'
        OR COALESCE(p.excerpt, '') ILIKE '%' || p_query || '%'
        OR public.tiptap_plain_text(p.content) ILIKE '%' || p_query || '%'
        OR EXISTS (
          SELECT 1
          FROM public.post_tags pt
          JOIN public.tags t ON t.id = pt.tag_id
          WHERE pt.post_id = p.id
            AND (t.name ILIKE '%' || p_query || '%' OR t.slug ILIKE '%' || p_query || '%')
        )
      )
      AND (p_category_slug IS NULL OR p_category_slug = '' OR c.slug = p_category_slug)
      AND (
        p_tag_slug IS NULL OR p_tag_slug = ''
        OR EXISTS (
          SELECT 1
          FROM public.post_tags pt
          JOIN public.tags t ON t.id = pt.tag_id
          WHERE pt.post_id = p.id AND t.slug = p_tag_slug
        )
      )
    ORDER BY p.published_at DESC NULLS LAST
    LIMIT LEAST(COALESCE(p_limit, 20), 50)
    OFFSET GREATEST(COALESCE(p_offset, 0), 0);
  $$;

  REVOKE ALL ON FUNCTION public.search_posts(TEXT, TEXT, TEXT, INT, INT) FROM PUBLIC;
  GRANT EXECUTE ON FUNCTION public.search_posts(TEXT, TEXT, TEXT, INT, INT) TO anon, authenticated;
