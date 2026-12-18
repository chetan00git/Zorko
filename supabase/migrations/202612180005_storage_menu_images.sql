-- ============================================================================
-- Migration 0005: Supabase Storage Bucket & Policies for Menu Images
-- ============================================================================

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'menu-images',
  'menu-images',
  true,
  5242880, -- 5 MB max file size
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/avif']
)
ON CONFLICT (id) DO UPDATE
SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- Public visitors can read/view menu images
CREATE POLICY "Public can view menu images"
  ON storage.objects
  FOR SELECT
  TO anon, authenticated
  USING (bucket_id = 'menu-images');

-- Only authorized admin or manager users can upload menu images
CREATE POLICY "Admin and manager can upload menu images"
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'menu-images'
    AND public.is_admin_or_manager()
  );

-- Only authorized admin or manager users can update menu images
CREATE POLICY "Admin and manager can update menu images"
  ON storage.objects
  FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'menu-images'
    AND public.is_admin_or_manager()
  )
  WITH CHECK (
    bucket_id = 'menu-images'
    AND public.is_admin_or_manager()
  );

-- Only authorized admin or manager users can delete menu images
CREATE POLICY "Admin and manager can delete menu images"
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'menu-images'
    AND public.is_admin_or_manager()
  );
