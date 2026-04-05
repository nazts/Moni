-- ============================================
-- FIX: Trigger handle_new_user
-- El email viene en NEW.email, no en raw_user_meta_data
-- Ejecutar en Supabase SQL Editor
-- ============================================

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, email)
  VALUES (
    NEW.id,
    COALESCE(NEW.email, NEW.raw_user_meta_data ->> 'email')
  )
  ON CONFLICT (id) DO UPDATE
    SET email = COALESCE(NEW.email, NEW.raw_user_meta_data ->> 'email');
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Backfill: sincronizar usuarios existentes que no tienen perfil o tienen email nulo
INSERT INTO public.profiles (id, email)
SELECT id, email FROM auth.users
ON CONFLICT (id) DO UPDATE
  SET email = EXCLUDED.email
  WHERE profiles.email IS NULL OR profiles.email = '';
