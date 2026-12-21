-- RLS policies and RPC functions
-- 정책은 DROP 후 재생성(재실행 가능). 004 적용 후에는 이 파일 전체 재실행 금지(RPC가 구버전으로 덮어씀).

-- Helper: is current user admin?
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(
    (SELECT is_admin FROM public.profiles WHERE id = auth.uid()),
    FALSE
  );
$$;

-- ---------------------------------------------------------------------------
-- RLS enable
-- ---------------------------------------------------------------------------
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tags ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.posts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.post_tags ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.comment_reports ENABLE ROW LEVEL SECURITY;

-- profiles
DROP POLICY IF EXISTS profiles_select_own ON public.profiles;
CREATE POLICY profiles_select_own ON public.profiles
  FOR SELECT TO authenticated
  USING (id = auth.uid() OR public.is_admin());

DROP POLICY IF EXISTS profiles_update_own ON public.profiles;
CREATE POLICY profiles_update_own ON public.profiles
  FOR UPDATE TO authenticated
  USING (id = auth.uid())
  WITH CHECK (id = auth.uid());

-- categories — public read, admin write
DROP POLICY IF EXISTS categories_select_all ON public.categories;
CREATE POLICY categories_select_all ON public.categories
  FOR SELECT TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS categories_admin_all ON public.categories;
CREATE POLICY categories_admin_all ON public.categories
  FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- tags
DROP POLICY IF EXISTS tags_select_all ON public.tags;
CREATE POLICY tags_select_all ON public.tags
  FOR SELECT TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS tags_admin_all ON public.tags;
CREATE POLICY tags_admin_all ON public.tags
  FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- posts — published visible to all; admin sees all
DROP POLICY IF EXISTS posts_select_published ON public.posts;
CREATE POLICY posts_select_published ON public.posts
  FOR SELECT TO anon, authenticated
  USING (
    status = 'published'
    OR (auth.uid() IS NOT NULL AND public.is_admin())
  );

DROP POLICY IF EXISTS posts_admin_all ON public.posts;
CREATE POLICY posts_admin_all ON public.posts
  FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- post_tags
DROP POLICY IF EXISTS post_tags_select ON public.post_tags;
CREATE POLICY post_tags_select ON public.post_tags
  FOR SELECT TO anon, authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.posts p
      WHERE p.id = post_tags.post_id
        AND (p.status = 'published' OR public.is_admin())
    )
  );

DROP POLICY IF EXISTS post_tags_admin ON public.post_tags;
CREATE POLICY post_tags_admin ON public.post_tags
  FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- comments — no direct anon access to table (use view + RPC)
DROP POLICY IF EXISTS comments_admin_all ON public.comments;
CREATE POLICY comments_admin_all ON public.comments
  FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS comments_select_none_anon ON public.comments;
CREATE POLICY comments_select_none_anon ON public.comments
  FOR SELECT TO anon
  USING (false);

-- comment_reports — insert anon, admin read
DROP POLICY IF EXISTS comment_reports_insert_anon ON public.comment_reports;
CREATE POLICY comment_reports_insert_anon ON public.comment_reports
  FOR INSERT TO anon, authenticated
  WITH CHECK (true);

DROP POLICY IF EXISTS comment_reports_admin ON public.comment_reports;
CREATE POLICY comment_reports_admin ON public.comment_reports
  FOR SELECT TO authenticated
  USING (public.is_admin());

-- Grant view access
GRANT SELECT ON public.comments_public TO anon, authenticated;

-- ---------------------------------------------------------------------------
-- RPC: public comment operations (SECURITY DEFINER)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.post_allows_guest_comments(p_post_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.posts
    WHERE id = p_post_id
      AND status = 'published'
  );
$$;

REVOKE ALL ON FUNCTION public.post_allows_guest_comments(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.post_allows_guest_comments(UUID) TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.create_guest_comment(
  p_post_id UUID,
  p_parent_id UUID,
  p_nickname TEXT,
  p_password TEXT,
  p_content TEXT
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_id UUID;
BEGIN
  IF length(trim(p_nickname)) < 2 OR length(trim(p_nickname)) > 30 THEN
    RAISE EXCEPTION 'invalid nickname';
  END IF;
  IF length(p_password) < 4 OR length(p_password) > 72 THEN
    RAISE EXCEPTION 'invalid password';
  END IF;
  IF length(trim(p_content)) < 1 OR length(p_content) > 5000 THEN
    RAISE EXCEPTION 'invalid content';
  END IF;

  IF NOT public.post_allows_guest_comments(p_post_id) THEN
    RAISE EXCEPTION 'post not found';
  END IF;

  INSERT INTO public.comments (post_id, parent_id, nickname, password_hash, content, status)
  VALUES (
    p_post_id,
    p_parent_id,
    trim(p_nickname),
    extensions.crypt(p_password, extensions.gen_salt('bf')),
    trim(p_content),
    'pending'
  )
  RETURNING id INTO v_id;

  RETURN v_id;
END;
$$;

REVOKE ALL ON FUNCTION public.create_guest_comment FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.create_guest_comment TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.update_guest_comment(
  p_comment_id UUID,
  p_password TEXT,
  p_content TEXT
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_count INT;
BEGIN
  IF length(trim(p_content)) < 1 OR length(p_content) > 5000 THEN
    RAISE EXCEPTION 'invalid content';
  END IF;

  UPDATE public.comments
  SET content = trim(p_content), status = 'pending', updated_at = now()
  WHERE id = p_comment_id
    AND is_admin = FALSE
    AND status IN ('approved', 'pending')
    AND password_hash = extensions.crypt(p_password, password_hash);

  GET DIAGNOSTICS v_count = ROW_COUNT;
  RETURN v_count > 0;
END;
$$;

REVOKE ALL ON FUNCTION public.update_guest_comment FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.update_guest_comment TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.delete_guest_comment(
  p_comment_id UUID,
  p_password TEXT
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_count INT;
BEGIN
  UPDATE public.comments
  SET status = 'deleted', updated_at = now()
  WHERE id = p_comment_id
    AND is_admin = FALSE
    AND password_hash = extensions.crypt(p_password, password_hash);

  GET DIAGNOSTICS v_count = ROW_COUNT;
  RETURN v_count > 0;
END;
$$;

REVOKE ALL ON FUNCTION public.delete_guest_comment FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.delete_guest_comment TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.increment_post_view(p_post_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE public.posts
  SET view_count = view_count + 1
  WHERE id = p_post_id AND status = 'published';
END;
$$;

REVOKE ALL ON FUNCTION public.increment_post_view FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.increment_post_view TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.search_posts(
  p_query TEXT,
  p_category_slug TEXT DEFAULT NULL,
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
    )
    AND (p_category_slug IS NULL OR c.slug = p_category_slug)
  ORDER BY p.published_at DESC NULLS LAST
  LIMIT LEAST(p_limit, 50)
  OFFSET GREATEST(p_offset, 0);
$$;

REVOKE ALL ON FUNCTION public.search_posts FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.search_posts TO anon, authenticated;