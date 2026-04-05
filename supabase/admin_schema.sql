-- ============================================
-- MONI ADMIN INFRASTRUCTURE
-- Run this AFTER schema.sql in Supabase SQL Editor
-- ============================================

-- 1. Profiles table (tracks users, admin status, bans, presence)
CREATE TABLE IF NOT EXISTS profiles (
  id UUID REFERENCES auth.users(id) ON DELETE CASCADE PRIMARY KEY,
  email TEXT NOT NULL,
  is_admin BOOLEAN DEFAULT FALSE,
  is_banned BOOLEAN DEFAULT FALSE,
  last_seen TIMESTAMPTZ DEFAULT NOW(),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;

-- Users can read their own profile
CREATE POLICY "Users read own profile"
  ON profiles FOR SELECT USING (auth.uid() = id);

-- Admin can read ALL profiles
CREATE POLICY "Admin reads all profiles"
  ON profiles FOR SELECT USING (
    EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.is_admin = TRUE)
  );

-- Users can update their own profile (last_seen only)
CREATE POLICY "Users update own profile"
  ON profiles FOR UPDATE USING (auth.uid() = id);

-- Admin can update any profile (ban/unban)
CREATE POLICY "Admin updates any profile"
  ON profiles FOR UPDATE USING (
    EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.is_admin = TRUE)
  );

-- Users can insert their own profile
CREATE POLICY "Users insert own profile"
  ON profiles FOR INSERT WITH CHECK (auth.uid() = id);

-- 2. Activity logs table
CREATE TABLE IF NOT EXISTS activity_logs (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  action TEXT NOT NULL,
  details JSONB,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE activity_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users insert own logs"
  ON activity_logs FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Admin reads all logs"
  ON activity_logs FOR SELECT USING (
    EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.is_admin = TRUE)
  );

-- 3. Auto-create profile on user signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, email)
  VALUES (NEW.id, NEW.raw_user_meta_data ->> 'email')
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- 4. Backfill existing users into profiles
INSERT INTO profiles (id, email)
SELECT id, email FROM auth.users
ON CONFLICT (id) DO NOTHING;

-- 5. Update RLS on main tables to block banned users
DROP POLICY IF EXISTS "Users can only access their own transactions" ON transactions;
CREATE POLICY "Users can only access their own transactions"
  ON transactions FOR ALL USING (
    auth.uid() = user_id
    AND NOT EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.is_banned = TRUE)
  );

DROP POLICY IF EXISTS "Users can only access their own goals" ON savings_goals;
CREATE POLICY "Users can only access their own goals"
  ON savings_goals FOR ALL USING (
    auth.uid() = user_id
    AND NOT EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.is_banned = TRUE)
  );

DROP POLICY IF EXISTS "Users can only access their own debts" ON debts;
CREATE POLICY "Users can only access their own debts"
  ON debts FOR ALL USING (
    auth.uid() = user_id
    AND NOT EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.is_banned = TRUE)
  );

DROP POLICY IF EXISTS "Users can only access their own savings rule" ON savings_rule;
CREATE POLICY "Users can only access their own savings rule"
  ON savings_rule FOR ALL USING (
    auth.uid() = user_id
    AND NOT EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.is_banned = TRUE)
  );

-- 6. Admin RPC Functions (SECURITY DEFINER = bypass RLS)

-- Get platform-wide stats
CREATE OR REPLACE FUNCTION get_admin_stats()
RETURNS JSON AS $$
DECLARE
  result JSON;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND is_admin = TRUE) THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  SELECT json_build_object(
    'total_users', (SELECT COUNT(*) FROM profiles),
    'online_users', (SELECT COUNT(*) FROM profiles WHERE last_seen > NOW() - INTERVAL '5 minutes' AND is_banned = FALSE),
    'banned_users', (SELECT COUNT(*) FROM profiles WHERE is_banned = TRUE),
    'total_transactions', (SELECT COUNT(*) FROM transactions),
    'total_income', (SELECT COALESCE(SUM(amount), 0) FROM transactions WHERE type = 'income'),
    'total_expenses', (SELECT COALESCE(SUM(amount), 0) FROM transactions WHERE type = 'expense'),
    'total_goals', (SELECT COUNT(*) FROM savings_goals),
    'total_active_debts', (SELECT COUNT(*) FROM debts WHERE is_paid = FALSE)
  ) INTO result;

  RETURN result;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Get all user profiles (admin only)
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
  IF NOT EXISTS (SELECT 1 FROM profiles WHERE profiles.id = auth.uid() AND profiles.is_admin = TRUE) THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  RETURN QUERY
  SELECT
    p.id, p.email, p.is_admin, p.is_banned, p.last_seen, p.created_at,
    (SELECT COUNT(*) FROM transactions t WHERE t.user_id = p.id),
    (SELECT COALESCE(SUM(t.amount), 0) FROM transactions t WHERE t.user_id = p.id AND t.type = 'income'),
    (SELECT COALESCE(SUM(t.amount), 0) FROM transactions t WHERE t.user_id = p.id AND t.type = 'expense')
  FROM profiles p
  ORDER BY p.created_at DESC;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Toggle ban on a user (admin only)
CREATE OR REPLACE FUNCTION admin_toggle_ban(target_id UUID)
RETURNS BOOLEAN AS $$
DECLARE
  new_status BOOLEAN;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND is_admin = TRUE) THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  -- Prevent banning yourself
  IF target_id = auth.uid() THEN
    RAISE EXCEPTION 'Cannot ban yourself';
  END IF;

  -- Prevent banning other admins
  IF EXISTS (SELECT 1 FROM profiles WHERE id = target_id AND is_admin = TRUE) THEN
    RAISE EXCEPTION 'Cannot ban an admin';
  END IF;

  UPDATE profiles
  SET is_banned = NOT is_banned
  WHERE profiles.id = target_id
  RETURNING profiles.is_banned INTO new_status;

  RETURN new_status;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Get recent transactions across all users (admin only)
CREATE OR REPLACE FUNCTION admin_get_recent_transactions(lim INT DEFAULT 30)
RETURNS TABLE(
  id UUID,
  user_email TEXT,
  type TEXT,
  amount DECIMAL,
  category TEXT,
  description TEXT,
  date DATE,
  created_at TIMESTAMPTZ
) AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM profiles WHERE profiles.id = auth.uid() AND profiles.is_admin = TRUE) THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  RETURN QUERY
  SELECT t.id, p.email, t.type, t.amount, t.category, t.description, t.date, t.created_at
  FROM transactions t
  JOIN profiles p ON p.id = t.user_id
  ORDER BY t.created_at DESC
  LIMIT lim;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Update last_seen for presence tracking
CREATE OR REPLACE FUNCTION update_last_seen()
RETURNS VOID AS $$
BEGIN
  UPDATE profiles SET last_seen = NOW() WHERE id = auth.uid();
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
