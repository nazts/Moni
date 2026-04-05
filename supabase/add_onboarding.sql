-- =========================================================
-- MONI: ACTUALIZACIÓN DE PERFIL Y ONBOARDING
-- =========================================================
-- Añade los campos necesarios para manejar el cuestionario
-- de bienvenida para todos los usuarios.

ALTER TABLE profiles ADD COLUMN IF NOT EXISTS first_name TEXT;
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS last_name TEXT;
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS onboarding_completed BOOLEAN DEFAULT FALSE;
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS financial_profile JSONB DEFAULT '{}'::jsonb;
