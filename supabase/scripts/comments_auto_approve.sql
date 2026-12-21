-- 댓글 즉시 공개(승인 없음) · 수정 시에도 공개 유지 · 방문자 삭제 불가
-- 배포 DB에 한 번 실행 (fix_guest_comments_once.sql 과 동일한 함수 정의를 반영할 때도 사용)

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

-- create_guest_comment 본문은 fix_guest_comments_once.sql 과 같이 'approved'로 INSERT 하도록 배포되어 있어야 합니다.
-- status=pending 인 대기 댓글이 남아 있으면 한 번에 공개 처리:
UPDATE public.comments
SET status = 'approved', updated_at = now()
WHERE status = 'pending' AND is_admin = FALSE;

-- 관리자 댓글 닉네임 통일 (이메일·display_name 노출 방지)
UPDATE public.comments
SET nickname = '관리자'
WHERE is_admin = TRUE;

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
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'not admin';
  END IF;
  IF length(trim(p_content)) < 1 OR length(p_content) > 5000 THEN
    RAISE EXCEPTION 'invalid content';
  END IF;

  INSERT INTO public.comments (
    post_id, parent_id, nickname, password_hash, content, status, is_admin, is_private
  )
  VALUES (
    p_post_id,
    p_parent_id,
    '관리자',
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

NOTIFY pgrst, 'reload schema';