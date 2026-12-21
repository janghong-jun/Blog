-- =============================================================================
-- 블로그 CMS 스키마 전체 초기화 (개발·재설치용)
-- =============================================================================
-- ⚠️ public 스키마의 블로그 관련 데이터가 모두 삭제됩니다.
--    글, 댓글, 카테고리, 태그, profiles 행, Storage 객체(선택) 포함.
--    auth.users(로그인 계정)는 삭제되지 않습니다.
--
-- 실행 후 순서:
--   1. 001_initial_schema.sql
--   2. 002_rls_and_rpc.sql
--   3. 003_storage.sql
--   4. 004_security_search_comments.sql
--
-- 그다음 기존 Auth 사용자에 프로필·관리자 권한 복구:
--   INSERT INTO public.profiles (id, display_name)
--   SELECT id, COALESCE(email, id::text) FROM auth.users
--   ON CONFLICT (id) DO NOTHING;
--   UPDATE public.profiles SET is_admin = true WHERE id = 'YOUR_UUID';
-- =============================================================================

-- Storage 정책 (버킷 메타는 유지, 파일은 선택 삭제)
DROP POLICY IF EXISTS blog_media_public_read ON storage.objects;
DROP POLICY IF EXISTS blog_media_admin_upload ON storage.objects;
DROP POLICY IF EXISTS blog_media_admin_delete ON storage.objects;

-- 업로드된 이미지까지 지우려면 주석 해제
-- DELETE FROM storage.objects WHERE bucket_id = 'blog-media';

-- auth 트리거 (테이블 DROP 전)
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;

-- 뷰
DROP VIEW IF EXISTS public.comments_public CASCADE;

-- 테이블 (의존성 순)
DROP TABLE IF EXISTS public.comment_reports CASCADE;
DROP TABLE IF EXISTS public.comments CASCADE;
DROP TABLE IF EXISTS public.post_tags CASCADE;
DROP TABLE IF EXISTS public.posts CASCADE;
DROP TABLE IF EXISTS public.tags CASCADE;
DROP TABLE IF EXISTS public.categories CASCADE;
DROP TABLE IF EXISTS public.profiles CASCADE;

-- RPC / 헬퍼 (시그니처별 — 002·004 버전 모두)
DROP FUNCTION IF EXISTS public.search_posts(TEXT, TEXT, INT, INT);
DROP FUNCTION IF EXISTS public.search_posts(TEXT, TEXT, TEXT, INT, INT);
DROP FUNCTION IF EXISTS public.create_guest_comment(UUID, UUID, TEXT, TEXT, TEXT);
DROP FUNCTION IF EXISTS public.create_guest_comment(UUID, UUID, TEXT, TEXT, TEXT, BOOLEAN);
DROP FUNCTION IF EXISTS public.create_guest_comment(UUID, UUID, TEXT, TEXT, TEXT, BOOLEAN, TEXT);
DROP FUNCTION IF EXISTS public.post_allows_guest_comments(UUID);
DROP FUNCTION IF EXISTS public.create_admin_comment(UUID, UUID, TEXT);
DROP FUNCTION IF EXISTS public.update_guest_comment(UUID, TEXT, TEXT);
DROP FUNCTION IF EXISTS public.delete_guest_comment(UUID, TEXT);
DROP FUNCTION IF EXISTS public.increment_post_view(UUID);
DROP FUNCTION IF EXISTS public.report_comment(UUID, TEXT);
DROP FUNCTION IF EXISTS public.tiptap_plain_text(JSONB);
DROP FUNCTION IF EXISTS public.is_admin();
DROP FUNCTION IF EXISTS public.handle_new_user();
DROP FUNCTION IF EXISTS public.set_posts_updated_at();
DROP FUNCTION IF EXISTS public.comments_set_updated_at();
DROP FUNCTION IF EXISTS public.prevent_admin_flag_change() CASCADE;

-- ENUM
DROP TYPE IF EXISTS public.comment_status;
DROP TYPE IF EXISTS public.post_status;