-- Storage bucket for blog images (재실행 가능)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'blog-media',
  'blog-media',
  true,
  5242880,
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/gif']::text[]
)
ON CONFLICT (id) DO UPDATE SET public = true;

DROP POLICY IF EXISTS blog_media_public_read ON storage.objects;
CREATE POLICY blog_media_public_read ON storage.objects
  FOR SELECT TO anon, authenticated
  USING (bucket_id = 'blog-media');

DROP POLICY IF EXISTS blog_media_admin_upload ON storage.objects;
CREATE POLICY blog_media_admin_upload ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'blog-media' AND public.is_admin());

DROP POLICY IF EXISTS blog_media_admin_delete ON storage.objects;
CREATE POLICY blog_media_admin_delete ON storage.objects
  FOR DELETE TO authenticated
  USING (bucket_id = 'blog-media' AND public.is_admin());