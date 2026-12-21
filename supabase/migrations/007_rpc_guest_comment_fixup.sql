-- Fixes common create_guest_comment HTTP 400:
-- ambiguous RPC overload, missing is_private column, stale PostgREST cache.

CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;

ALTER TABLE public.comments
  ADD COLUMN IF NOT EXISTS is_private BOOLEAN NOT NULL DEFAULT FALSE;

DROP FUNCTION IF EXISTS public.create_guest_comment(UUID, UUID, TEXT, TEXT, TEXT);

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
  p_content TEXT,
  p_is_private BOOLEAN DEFAULT FALSE
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_id UUID;
  v_parent_post UUID;
  v_parent_status public.comment_status;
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

  IF p_parent_id IS NOT NULL THEN
    SELECT post_id, status INTO v_parent_post, v_parent_status
    FROM public.comments
    WHERE id = p_parent_id;
    IF v_parent_post IS DISTINCT FROM p_post_id OR v_parent_status IS DISTINCT FROM 'approved' THEN
      RAISE EXCEPTION 'invalid parent';
    END IF;
  END IF;

  IF (
    SELECT count(*) FROM public.comments
    WHERE post_id = p_post_id
      AND created_at > now() - interval '1 minute'
      AND status <> 'deleted'
  ) >= 8 THEN
    RAISE EXCEPTION 'rate limited';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.comments
    WHERE post_id = p_post_id
      AND nickname = trim(p_nickname)
      AND created_at > now() - interval '30 seconds'
      AND status <> 'deleted'
  ) THEN
    RAISE EXCEPTION 'rate limited';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.comments
    WHERE post_id = p_post_id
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
    p_post_id,
    p_parent_id,
    trim(p_nickname),
    extensions.crypt(p_password, extensions.gen_salt('bf')),
    trim(p_content),
    'pending',
    COALESCE(p_is_private, FALSE)
  )
  RETURNING id INTO v_id;

  RETURN v_id;
END;
$$;

REVOKE ALL ON FUNCTION public.create_guest_comment(UUID, UUID, TEXT, TEXT, TEXT, BOOLEAN) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.create_guest_comment(UUID, UUID, TEXT, TEXT, TEXT, BOOLEAN) TO anon, authenticated;

NOTIFY pgrst, 'reload schema';