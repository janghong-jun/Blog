-- 댓글 RPC만 고칠 때: 이 파일만 SQL Editor에서 1회 실행하세요.
-- (001~004를 처음부터 다시 돌릴 필요 없음. 004를 다시 실행해도 됩니다.)

CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;

ALTER TABLE public.comments
  ADD COLUMN IF NOT EXISTS is_private BOOLEAN NOT NULL DEFAULT FALSE;

-- 이름만으로는 DROP/GRANT 불가할 수 있어 시그니처별로 전부 제거
DO $$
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
END $$;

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

NOTIFY pgrst, 'reload schema';