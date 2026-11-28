-- Fotos de perfil. Lectura pública (se muestran en la app); cada vecino sube solo a su carpeta.
-- users.avatar_url ya es editable por su dueño (policy users_actualizar_su_avatar en 0001).
DO $$
BEGIN
  INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  VALUES ('avatars', 'avatars', true, 1048576, ARRAY['image/jpeg', 'image/png', 'image/webp'])
  ON CONFLICT (id) DO NOTHING;
  DROP POLICY IF EXISTS avatars_subir_propia_carpeta ON storage.objects;
  CREATE POLICY avatars_subir_propia_carpeta ON storage.objects FOR INSERT TO authenticated
    WITH CHECK (bucket_id = 'avatars' AND (storage.foldername(name))[1] = auth.uid()::text);
EXCEPTION WHEN undefined_table OR undefined_function THEN
  RAISE NOTICE 'Sin Supabase Storage: los perfiles se quedan con las iniciales.';
END $$;
