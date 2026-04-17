-- =========================================================
-- MONI: Reparacion de requisitos runtime (idempotente)
-- Ejecutar en bases existentes para alinear esquema + RPCs.
-- =========================================================

-- 0) Tabla profiles minima (por seguridad en entornos incompletos)
CREATE TABLE IF NOT EXISTS profiles (
  id UUID REFERENCES auth.users(id) ON DELETE CASCADE PRIMARY KEY,
  email TEXT,
  is_admin BOOLEAN DEFAULT FALSE,
  is_banned BOOLEAN DEFAULT FALSE,
  last_seen TIMESTAMPTZ DEFAULT NOW(),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 1) Onboarding: columnas requeridas por frontend
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS first_name TEXT;
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS last_name TEXT;
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS onboarding_completed BOOLEAN DEFAULT FALSE;
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS financial_profile JSONB DEFAULT '{}'::jsonb;
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS is_admin BOOLEAN DEFAULT FALSE;
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS is_banned BOOLEAN DEFAULT FALSE;
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS last_seen TIMESTAMPTZ DEFAULT NOW();
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ DEFAULT NOW();

UPDATE profiles
SET onboarding_completed = COALESCE(onboarding_completed, FALSE)
WHERE onboarding_completed IS NULL;

UPDATE profiles
SET financial_profile = COALESCE(financial_profile, '{}'::jsonb)
WHERE financial_profile IS NULL;

-- 2) Cuentas: tabla + columnas de relacion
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

DO $$
DECLARE
  constraint_to_drop TEXT;
BEGIN
  SELECT con.conname
  INTO constraint_to_drop
  FROM pg_constraint con
  JOIN pg_class rel ON rel.oid = con.conrelid
  JOIN pg_namespace nsp ON nsp.oid = con.connamespace
  WHERE rel.relname = 'payment_reminders'
    AND nsp.nspname = 'public'
    AND con.contype = 'c'
    AND pg_get_constraintdef(con.oid) ILIKE '%kind IN%';

  IF constraint_to_drop IS NOT NULL THEN
    EXECUTE format('ALTER TABLE public.payment_reminders DROP CONSTRAINT %I', constraint_to_drop);
  END IF;

  ALTER TABLE public.payment_reminders
    ADD CONSTRAINT payment_reminders_kind_check
    CHECK (kind IN ('credit_card', 'debt_person', 'subscription', 'payment'));
EXCEPTION
  WHEN duplicate_object THEN
    NULL;
END
$$;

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

-- 3) RLS para accounts
ALTER TABLE accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE monthly_budgets ENABLE ROW LEVEL SECURITY;
ALTER TABLE payment_reminders ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can only access their own accounts" ON accounts;
DROP POLICY IF EXISTS "accounts_all" ON accounts;
DROP POLICY IF EXISTS "Users can only access their own monthly budgets" ON monthly_budgets;
DROP POLICY IF EXISTS "monthly_budgets_all" ON monthly_budgets;
DROP POLICY IF EXISTS "Users can only access their own payment reminders" ON payment_reminders;
DROP POLICY IF EXISTS "payment_reminders_all" ON payment_reminders;

CREATE POLICY "accounts_all"
  ON accounts FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "monthly_budgets_all"
  ON monthly_budgets FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "payment_reminders_all"
  ON payment_reminders FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- 4) Helper funcs para seguridad admin (evita recursion de RLS)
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

-- 5) RPCs usadas por la app
CREATE OR REPLACE FUNCTION update_last_seen()
RETURNS VOID AS $$
BEGIN
  UPDATE profiles SET last_seen = NOW() WHERE id = auth.uid();
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE FUNCTION get_admin_advanced_stats()
RETURNS JSON AS $$
DECLARE result JSON;
BEGIN
  IF NOT public.is_admin(auth.uid()) THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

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
RETURNS TABLE(
  id UUID,
  email TEXT,
  is_admin BOOLEAN,
  is_banned BOOLEAN,
  last_seen TIMESTAMPTZ,
  created_at TIMESTAMPTZ,
  transaction_count BIGINT,
  total_income NUMERIC,
  total_expenses NUMERIC
) AS $$
BEGIN
  IF NOT public.is_admin(auth.uid()) THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  RETURN QUERY
  SELECT
    p.id,
    p.email,
    p.is_admin,
    p.is_banned,
    p.last_seen,
    p.created_at,
    (SELECT COUNT(*) FROM transactions t WHERE t.user_id = p.id),
    (SELECT COALESCE(SUM(t.amount), 0) FROM transactions t WHERE t.user_id = p.id AND t.type = 'income'),
    (SELECT COALESCE(SUM(t.amount), 0) FROM transactions t WHERE t.user_id = p.id AND t.type = 'expense')
  FROM profiles p
  ORDER BY p.created_at DESC;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE FUNCTION admin_toggle_ban(target_id UUID)
RETURNS BOOLEAN AS $$
DECLARE new_status BOOLEAN;
BEGIN
  IF NOT public.is_admin(auth.uid()) THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  IF target_id = auth.uid() THEN
    RAISE EXCEPTION 'Cannot ban yourself';
  END IF;

  IF public.is_admin(target_id) THEN
    RAISE EXCEPTION 'Cannot ban an admin';
  END IF;

  UPDATE profiles
  SET is_banned = NOT is_banned
  WHERE profiles.id = target_id
  RETURNING profiles.is_banned INTO new_status;

  RETURN new_status;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION update_last_seen() TO authenticated;
GRANT EXECUTE ON FUNCTION get_admin_advanced_stats() TO authenticated;
GRANT EXECUTE ON FUNCTION admin_get_all_profiles() TO authenticated;
GRANT EXECUTE ON FUNCTION admin_toggle_ban(UUID) TO authenticated;

-- 6) Vista de verificacion rapida (consulta opcional)
-- SELECT
--   EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name='accounts') AS has_accounts,
--   EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='transactions' AND column_name='account_id') AS has_tx_account_id,
--   EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='debts' AND column_name='account_id') AS has_debt_account_id,
--   EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='profiles' AND column_name='onboarding_completed') AS has_onboarding_completed,
--   EXISTS (SELECT 1 FROM pg_proc WHERE proname='update_last_seen') AS has_update_last_seen,
--   EXISTS (SELECT 1 FROM pg_proc WHERE proname='admin_get_all_profiles') AS has_admin_get_all_profiles,
--   EXISTS (SELECT 1 FROM pg_proc WHERE proname='get_admin_advanced_stats') AS has_get_admin_advanced_stats;
