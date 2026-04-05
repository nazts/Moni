-- ============================================
-- MONI ADMIN INFRASTRUCTURE V2 (Advanced)
-- Run this in Supabase SQL Editor
-- ============================================

-- 1. System Settings (Mantenimiento, variables globales)
CREATE TABLE IF NOT EXISTS system_settings (
  key TEXT PRIMARY KEY,
  value JSONB NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  updated_by UUID REFERENCES auth.users(id)
);

-- Configs por defecto
INSERT INTO system_settings (key, value) VALUES 
('maintenance_mode', 'false'),
('app_name', '"Moni Finance"'),
('default_currency', '"USD"')
ON CONFLICT (key) DO NOTHING;

-- 2. Global Categories (CRUD de categorías)
CREATE TABLE IF NOT EXISTS global_categories (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  type TEXT CHECK (type IN ('income', 'expense', 'account')) NOT NULL,
  icon TEXT,
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. Notifications (Anuncios a usuarios)
CREATE TABLE IF NOT EXISTS sys_notifications (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  sender_id UUID REFERENCES auth.users(id),
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  target_group TEXT NOT NULL, -- 'all', 'active', 'inactive'
  sent_at TIMESTAMPTZ DEFAULT NOW()
);

-- 4. Admin Security Logs (Auditoría)
CREATE TABLE IF NOT EXISTS admin_audit_logs (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  admin_id UUID REFERENCES auth.users(id),
  action TEXT NOT NULL,
  target_email TEXT,
  details JSONB,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- RLS para las nuevas tablas
ALTER TABLE system_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE global_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE sys_notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE admin_audit_logs ENABLE ROW LEVEL SECURITY;

-- Políticas: Solo Admins pueden modificar (Lectura pública para sys_settings y categories)
CREATE POLICY "Public reads settings" ON system_settings FOR SELECT USING (TRUE);
CREATE POLICY "Public reads categories" ON global_categories FOR SELECT USING (is_active = TRUE);

CREATE POLICY "Admins full access settings" ON system_settings FOR ALL USING (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.is_admin = TRUE));
CREATE POLICY "Admins full access categories" ON global_categories FOR ALL USING (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.is_admin = TRUE));
CREATE POLICY "Admins full access notifications" ON sys_notifications FOR ALL USING (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.is_admin = TRUE));
CREATE POLICY "Admins insert logs" ON admin_audit_logs FOR INSERT WITH CHECK (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.is_admin = TRUE));
CREATE POLICY "Admins select logs" ON admin_audit_logs FOR SELECT USING (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.is_admin = TRUE));

-- 5. Enhanced metrics function
CREATE OR REPLACE FUNCTION get_admin_advanced_stats()
RETURNS JSON AS $$
DECLARE
  result JSON;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND is_admin = TRUE) THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  SELECT json_build_object(
    -- Usuarios
    'total_users', (SELECT COUNT(*) FROM profiles),
    'active_today', (SELECT COUNT(*) FROM profiles WHERE last_seen > NOW() - INTERVAL '24 hours'),
    'active_this_week', (SELECT COUNT(*) FROM profiles WHERE last_seen > NOW() - INTERVAL '7 days'),
    'inactive_30_days', (SELECT COUNT(*) FROM profiles WHERE last_seen < NOW() - INTERVAL '30 days'),
    
    -- Financiero
    'total_transactions', (SELECT COUNT(*) FROM transactions),
    'avg_tx_per_user', CASE WHEN (SELECT COUNT(*) FROM profiles) > 0 THEN (SELECT COUNT(*) FROM transactions) / (SELECT COUNT(*) FROM profiles) ELSE 0 END,
    'top_category', (SELECT category FROM transactions GROUP BY category ORDER BY COUNT(*) DESC LIMIT 1),
    'users_with_goals', (SELECT COUNT(DISTINCT user_id) FROM savings_goals)
  ) INTO result;

  RETURN result;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
