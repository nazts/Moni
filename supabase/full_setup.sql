-- ============================================
-- MONI FINANCE - FULL DATABASE SETUP v2
-- Version sin recursión infinita en RLS
-- Es idempotente (seguro de re-ejecutar)
-- ============================================

-- ============================================
-- 1. CORE TABLES
-- ============================================

CREATE TABLE IF NOT EXISTS transactions (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  account_id UUID,
  type TEXT CHECK (type IN ('income', 'expense')) NOT NULL,
  amount DECIMAL(12,2) NOT NULL,
  category TEXT NOT NULL,
  description TEXT,
  date DATE NOT NULL DEFAULT CURRENT_DATE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS savings_goals (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  name TEXT NOT NULL,
  target_amount DECIMAL(12,2) NOT NULL,
  current_amount DECIMAL(12,2) DEFAULT 0,
  description TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS debts (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  account_id UUID,
  creditor TEXT NOT NULL,
  amount DECIMAL(12,2) NOT NULL,
  description TEXT,
  due_date DATE,
  is_paid BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS savings_rule (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL UNIQUE,
  necessities_pct INTEGER DEFAULT 50,
  wants_pct INTEGER DEFAULT 30,
  savings_pct INTEGER DEFAULT 20,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS accounts (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  name TEXT NOT NULL,
  type TEXT CHECK (type IN ('debit', 'credit')) NOT NULL,
  initial_balance DECIMAL(12,2) DEFAULT 0,
  credit_limit DECIMAL(12,2) DEFAULT 0,
  color TEXT DEFAULT '#34c759',
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS monthly_budgets (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  category TEXT NOT NULL,
  limit_amount DECIMAL(12,2) NOT NULL,
  month_start DATE NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS monthly_budgets_user_category_month_key
  ON monthly_budgets(user_id, category, month_start);

CREATE TABLE IF NOT EXISTS payment_reminders (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  title TEXT NOT NULL,
  kind TEXT CHECK (kind IN ('credit_card', 'debt_person', 'subscription', 'payment')) NOT NULL,
  due_date DATE NOT NULL,
  remind_days_before INTEGER DEFAULT 3,
  notes TEXT,
  is_done BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE transactions ADD COLUMN IF NOT EXISTS account_id UUID;
ALTER TABLE debts ADD COLUMN IF NOT EXISTS account_id UUID;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM information_schema.table_constraints
    WHERE constraint_name = 'transactions_account_id_fkey'
      AND table_name = 'transactions'
  ) THEN
    ALTER TABLE transactions
      ADD CONSTRAINT transactions_account_id_fkey
      FOREIGN KEY (account_id)
      REFERENCES accounts(id)
      ON DELETE SET NULL;
  END IF;
END
$$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM information_schema.table_constraints
    WHERE constraint_name = 'debts_account_id_fkey'
      AND table_name = 'debts'
  ) THEN
    ALTER TABLE debts
      ADD CONSTRAINT debts_account_id_fkey
      FOREIGN KEY (account_id)
      REFERENCES accounts(id)
      ON DELETE SET NULL;
  END IF;
END
$$;

-- ============================================
-- 2. ADMIN / PROFILES TABLES
-- ============================================

CREATE TABLE IF NOT EXISTS profiles (
  id UUID REFERENCES auth.users(id) ON DELETE CASCADE PRIMARY KEY,
  email TEXT NOT NULL,
  is_admin BOOLEAN DEFAULT FALSE,
  is_banned BOOLEAN DEFAULT FALSE,
  last_seen TIMESTAMPTZ DEFAULT NOW(),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS activity_logs (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  action TEXT NOT NULL,
  details JSONB,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- 3. ADMIN V2 TABLES
-- ============================================

CREATE TABLE IF NOT EXISTS system_settings (
  key TEXT PRIMARY KEY,
  value JSONB NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  updated_by UUID REFERENCES auth.users(id)
);

INSERT INTO system_settings (key, value) VALUES
  ('maintenance_mode', 'false'),
  ('app_name', '"Moni Finance"'),
  ('default_currency', '"USD"')
ON CONFLICT (key) DO NOTHING;

CREATE TABLE IF NOT EXISTS global_categories (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  type TEXT CHECK (type IN ('income', 'expense', 'account')) NOT NULL,
  icon TEXT,
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS sys_notifications (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  sender_id UUID REFERENCES auth.users(id),
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  target_group TEXT NOT NULL,
  sent_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS admin_audit_logs (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  admin_id UUID REFERENCES auth.users(id),
  action TEXT NOT NULL,
  target_email TEXT,
  details JSONB,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- 4. ENABLE ROW LEVEL SECURITY
-- ============================================

ALTER TABLE transactions      ENABLE ROW LEVEL SECURITY;
ALTER TABLE savings_goals     ENABLE ROW LEVEL SECURITY;
ALTER TABLE debts             ENABLE ROW LEVEL SECURITY;
ALTER TABLE savings_rule      ENABLE ROW LEVEL SECURITY;
ALTER TABLE accounts          ENABLE ROW LEVEL SECURITY;
ALTER TABLE monthly_budgets   ENABLE ROW LEVEL SECURITY;
ALTER TABLE payment_reminders ENABLE ROW LEVEL SECURITY;
ALTER TABLE profiles          ENABLE ROW LEVEL SECURITY;
ALTER TABLE activity_logs     ENABLE ROW LEVEL SECURITY;
ALTER TABLE system_settings   ENABLE ROW LEVEL SECURITY;
ALTER TABLE global_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE sys_notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE admin_audit_logs  ENABLE ROW LEVEL SECURITY;

-- ============================================
-- 5. HELPER FUNCTIONS (SECURITY DEFINER)
-- Estas funciones corren sin RLS para evitar
-- la recursión infinita al verificar is_admin
-- e is_banned dentro de las políticas.
-- ============================================

CREATE OR REPLACE FUNCTION public.is_admin(uid UUID DEFAULT auth.uid())
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
  SELECT COALESCE(
    (SELECT is_admin FROM public.profiles WHERE id = uid LIMIT 1),
    FALSE
  );
$$;

CREATE OR REPLACE FUNCTION public.is_banned(uid UUID DEFAULT auth.uid())
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
  SELECT COALESCE(
    (SELECT is_banned FROM public.profiles WHERE id = uid LIMIT 1),
    FALSE
  );
$$;

GRANT EXECUTE ON FUNCTION public.is_admin(UUID) TO authenticated, anon;
GRANT EXECUTE ON FUNCTION public.is_banned(UUID) TO authenticated, anon;

-- ============================================
-- 6. DROP TODAS LAS POLÍTICAS ANTERIORES
-- ============================================

DROP POLICY IF EXISTS "Users can only access their own transactions"   ON transactions;
DROP POLICY IF EXISTS "Users can only access their own goals"          ON savings_goals;
DROP POLICY IF EXISTS "Users can only access their own debts"          ON debts;
DROP POLICY IF EXISTS "Users can only access their own savings rule"   ON savings_rule;
DROP POLICY IF EXISTS "Users can only access their own accounts"       ON accounts;
DROP POLICY IF EXISTS "Users read own profile"                         ON profiles;
DROP POLICY IF EXISTS "Admin reads all profiles"                       ON profiles;
DROP POLICY IF EXISTS "Users update own profile"                       ON profiles;
DROP POLICY IF EXISTS "Admin updates any profile"                      ON profiles;
DROP POLICY IF EXISTS "Users insert own profile"                       ON profiles;
DROP POLICY IF EXISTS "Users insert own logs"                          ON activity_logs;
DROP POLICY IF EXISTS "Admin reads all logs"                           ON activity_logs;
DROP POLICY IF EXISTS "Public reads settings"                          ON system_settings;
DROP POLICY IF EXISTS "Admins full access settings"                    ON system_settings;
DROP POLICY IF EXISTS "Public reads categories"                        ON global_categories;
DROP POLICY IF EXISTS "Admins full access categories"                  ON global_categories;
DROP POLICY IF EXISTS "Admins full access notifications"               ON sys_notifications;
DROP POLICY IF EXISTS "Admins insert logs"                             ON admin_audit_logs;
DROP POLICY IF EXISTS "Admins select logs"                             ON admin_audit_logs;
-- nuevas (por si se re-ejecuta)
DROP POLICY IF EXISTS "transactions_all"      ON transactions;
DROP POLICY IF EXISTS "savings_goals_all"     ON savings_goals;
DROP POLICY IF EXISTS "debts_all"             ON debts;
DROP POLICY IF EXISTS "savings_rule_all"      ON savings_rule;
DROP POLICY IF EXISTS "accounts_all"          ON accounts;
DROP POLICY IF EXISTS "monthly_budgets_all"   ON monthly_budgets;
DROP POLICY IF EXISTS "payment_reminders_all" ON payment_reminders;
DROP POLICY IF EXISTS "profiles_select"       ON profiles;
DROP POLICY IF EXISTS "profiles_update"       ON profiles;
DROP POLICY IF EXISTS "profiles_insert"       ON profiles;
DROP POLICY IF EXISTS "activity_logs_insert"  ON activity_logs;
DROP POLICY IF EXISTS "activity_logs_admin_select"    ON activity_logs;
DROP POLICY IF EXISTS "system_settings_public_read"   ON system_settings;
DROP POLICY IF EXISTS "system_settings_admin_write"   ON system_settings;
DROP POLICY IF EXISTS "global_categories_public_read" ON global_categories;
DROP POLICY IF EXISTS "global_categories_admin_all"   ON global_categories;
DROP POLICY IF EXISTS "sys_notifications_admin_all"   ON sys_notifications;
DROP POLICY IF EXISTS "admin_audit_logs_all"          ON admin_audit_logs;

-- ============================================
-- 7. POLÍTICAS SIN RECURSIÓN
-- ============================================

-- TRANSACTIONS
CREATE POLICY "transactions_all"
  ON transactions FOR ALL
  USING (auth.uid() = user_id AND NOT public.is_banned(auth.uid()));

-- SAVINGS GOALS
CREATE POLICY "savings_goals_all"
  ON savings_goals FOR ALL
  USING (auth.uid() = user_id AND NOT public.is_banned(auth.uid()));

-- DEBTS
CREATE POLICY "debts_all"
  ON debts FOR ALL
  USING (auth.uid() = user_id AND NOT public.is_banned(auth.uid()));

-- SAVINGS RULE
CREATE POLICY "savings_rule_all"
  ON savings_rule FOR ALL
  USING (auth.uid() = user_id AND NOT public.is_banned(auth.uid()));

-- ACCOUNTS
CREATE POLICY "accounts_all"
  ON accounts FOR ALL
  USING (auth.uid() = user_id AND NOT public.is_banned(auth.uid()));

-- MONTHLY BUDGETS
CREATE POLICY "monthly_budgets_all"
  ON monthly_budgets FOR ALL
  USING (auth.uid() = user_id AND NOT public.is_banned(auth.uid()));

-- PAYMENT REMINDERS
CREATE POLICY "payment_reminders_all"
  ON payment_reminders FOR ALL
  USING (auth.uid() = user_id AND NOT public.is_banned(auth.uid()));

-- PROFILES: select propio O admin (usando función helper)
CREATE POLICY "profiles_select"
  ON profiles FOR SELECT
  USING (auth.uid() = id OR public.is_admin(auth.uid()));

-- PROFILES: update propio O admin
CREATE POLICY "profiles_update"
  ON profiles FOR UPDATE
  USING (auth.uid() = id OR public.is_admin(auth.uid()));

-- PROFILES: insert solo el propio (el trigger lo hace)
CREATE POLICY "profiles_insert"
  ON profiles FOR INSERT
  WITH CHECK (auth.uid() = id);

-- ACTIVITY LOGS
CREATE POLICY "activity_logs_insert"
  ON activity_logs FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "activity_logs_admin_select"
  ON activity_logs FOR SELECT
  USING (public.is_admin(auth.uid()));

-- SYSTEM SETTINGS
CREATE POLICY "system_settings_public_read"
  ON system_settings FOR SELECT USING (TRUE);

CREATE POLICY "system_settings_admin_write"
  ON system_settings FOR ALL
  USING (public.is_admin(auth.uid()));

-- GLOBAL CATEGORIES
CREATE POLICY "global_categories_public_read"
  ON global_categories FOR SELECT USING (is_active = TRUE);

CREATE POLICY "global_categories_admin_all"
  ON global_categories FOR ALL
  USING (public.is_admin(auth.uid()));

-- SYS NOTIFICATIONS
CREATE POLICY "sys_notifications_admin_all"
  ON sys_notifications FOR ALL
  USING (public.is_admin(auth.uid()));

-- ADMIN AUDIT LOGS
CREATE POLICY "admin_audit_logs_all"
  ON admin_audit_logs FOR ALL
  USING (public.is_admin(auth.uid()));

-- ============================================
-- 8. TRIGGER: Auto-crear perfil al registrarse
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

-- Backfill usuarios existentes sin perfil
INSERT INTO public.profiles (id, email)
SELECT id, email FROM auth.users
ON CONFLICT (id) DO UPDATE
  SET email = EXCLUDED.email
  WHERE profiles.email IS NULL OR profiles.email = '';

-- ============================================
-- 9. RPC FUNCTIONS (Admin) - SECURITY DEFINER
-- ============================================

CREATE OR REPLACE FUNCTION get_admin_stats()
RETURNS JSON AS $$
DECLARE result JSON;
BEGIN
  IF NOT public.is_admin(auth.uid()) THEN RAISE EXCEPTION 'Unauthorized'; END IF;
  SELECT json_build_object(
    'total_users',        (SELECT COUNT(*) FROM profiles),
    'online_users',       (SELECT COUNT(*) FROM profiles WHERE last_seen > NOW() - INTERVAL '5 minutes' AND is_banned = FALSE),
    'banned_users',       (SELECT COUNT(*) FROM profiles WHERE is_banned = TRUE),
    'total_transactions', (SELECT COUNT(*) FROM transactions),
    'total_income',       (SELECT COALESCE(SUM(amount),0) FROM transactions WHERE type = 'income'),
    'total_expenses',     (SELECT COALESCE(SUM(amount),0) FROM transactions WHERE type = 'expense'),
    'total_goals',        (SELECT COUNT(*) FROM savings_goals),
    'total_active_debts', (SELECT COUNT(*) FROM debts WHERE is_paid = FALSE)
  ) INTO result;
  RETURN result;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE FUNCTION get_admin_advanced_stats()
RETURNS JSON AS $$
DECLARE result JSON;
BEGIN
  IF NOT public.is_admin(auth.uid()) THEN RAISE EXCEPTION 'Unauthorized'; END IF;
  SELECT json_build_object(
    'total_users',        (SELECT COUNT(*) FROM profiles),
    'active_today',       (SELECT COUNT(*) FROM profiles WHERE last_seen > NOW() - INTERVAL '24 hours'),
    'active_this_week',   (SELECT COUNT(*) FROM profiles WHERE last_seen > NOW() - INTERVAL '7 days'),
    'inactive_30_days',   (SELECT COUNT(*) FROM profiles WHERE last_seen < NOW() - INTERVAL '30 days'),
    'total_transactions', (SELECT COUNT(*) FROM transactions),
    'avg_tx_per_user',    CASE WHEN (SELECT COUNT(*) FROM profiles) > 0 THEN (SELECT COUNT(*) FROM transactions) / (SELECT COUNT(*) FROM profiles) ELSE 0 END,
    'top_category',       (SELECT category FROM transactions GROUP BY category ORDER BY COUNT(*) DESC LIMIT 1),
    'users_with_goals',   (SELECT COUNT(DISTINCT user_id) FROM savings_goals)
  ) INTO result;
  RETURN result;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE FUNCTION admin_get_all_profiles()
RETURNS TABLE(id UUID, email TEXT, is_admin BOOLEAN, is_banned BOOLEAN, last_seen TIMESTAMPTZ, created_at TIMESTAMPTZ, transaction_count BIGINT, total_income NUMERIC, total_expenses NUMERIC)
AS $$
BEGIN
  IF NOT public.is_admin(auth.uid()) THEN RAISE EXCEPTION 'Unauthorized'; END IF;
  RETURN QUERY
  SELECT p.id, p.email, p.is_admin, p.is_banned, p.last_seen, p.created_at,
    (SELECT COUNT(*) FROM transactions t WHERE t.user_id = p.id),
    (SELECT COALESCE(SUM(t.amount),0) FROM transactions t WHERE t.user_id = p.id AND t.type = 'income'),
    (SELECT COALESCE(SUM(t.amount),0) FROM transactions t WHERE t.user_id = p.id AND t.type = 'expense')
  FROM profiles p ORDER BY p.created_at DESC;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE FUNCTION admin_toggle_ban(target_id UUID)
RETURNS BOOLEAN AS $$
DECLARE new_status BOOLEAN;
BEGIN
  IF NOT public.is_admin(auth.uid()) THEN RAISE EXCEPTION 'Unauthorized'; END IF;
  IF target_id = auth.uid() THEN RAISE EXCEPTION 'Cannot ban yourself'; END IF;
  IF public.is_admin(target_id) THEN RAISE EXCEPTION 'Cannot ban an admin'; END IF;
  UPDATE profiles SET is_banned = NOT is_banned WHERE profiles.id = target_id RETURNING profiles.is_banned INTO new_status;
  RETURN new_status;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE FUNCTION admin_get_recent_transactions(lim INT DEFAULT 30)
RETURNS TABLE(id UUID, user_email TEXT, type TEXT, amount DECIMAL, category TEXT, description TEXT, date DATE, created_at TIMESTAMPTZ)
AS $$
BEGIN
  IF NOT public.is_admin(auth.uid()) THEN RAISE EXCEPTION 'Unauthorized'; END IF;
  RETURN QUERY
  SELECT t.id, p.email, t.type, t.amount, t.category, t.description, t.date, t.created_at
  FROM transactions t JOIN profiles p ON p.id = t.user_id
  ORDER BY t.created_at DESC LIMIT lim;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE FUNCTION update_last_seen()
RETURNS VOID AS $$
BEGIN
  UPDATE profiles SET last_seen = NOW() WHERE id = auth.uid();
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================
-- LISTO. Sin recursión infinita.
-- ============================================
