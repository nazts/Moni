-- PASO 1: Borrar todo lo viejo
DROP POLICY IF EXISTS "Users can only access their own transactions" ON transactions;
DROP POLICY IF EXISTS "transactions_all" ON transactions;
DROP POLICY IF EXISTS "p_transactions" ON transactions;
DROP POLICY IF EXISTS "Users can only access their own goals" ON savings_goals;
DROP POLICY IF EXISTS "savings_goals_all" ON savings_goals;
DROP POLICY IF EXISTS "p_savings_goals" ON savings_goals;
DROP POLICY IF EXISTS "Users can only access their own debts" ON debts;
DROP POLICY IF EXISTS "debts_all" ON debts;
DROP POLICY IF EXISTS "p_debts" ON debts;
DROP POLICY IF EXISTS "Users can only access their own savings rule" ON savings_rule;
DROP POLICY IF EXISTS "savings_rule_all" ON savings_rule;
DROP POLICY IF EXISTS "p_savings_rule" ON savings_rule;
DROP POLICY IF EXISTS "Users read own profile" ON profiles;
DROP POLICY IF EXISTS "Admin reads all profiles" ON profiles;
DROP POLICY IF EXISTS "Users update own profile" ON profiles;
DROP POLICY IF EXISTS "Admin updates any profile" ON profiles;
DROP POLICY IF EXISTS "Users insert own profile" ON profiles;
DROP POLICY IF EXISTS "Admin full access profiles" ON profiles;
DROP POLICY IF EXISTS "profiles_select" ON profiles;
DROP POLICY IF EXISTS "profiles_update" ON profiles;
DROP POLICY IF EXISTS "profiles_insert" ON profiles;
DROP POLICY IF EXISTS "profiles_delete" ON profiles;
DROP POLICY IF EXISTS "p_profiles_select" ON profiles;
DROP POLICY IF EXISTS "p_profiles_update" ON profiles;
DROP POLICY IF EXISTS "p_profiles_insert" ON profiles;
DROP POLICY IF EXISTS "p_profiles_delete" ON profiles;
DROP POLICY IF EXISTS "Users insert own logs" ON activity_logs;
DROP POLICY IF EXISTS "Admin reads all logs" ON activity_logs;
DROP POLICY IF EXISTS "activity_logs_insert" ON activity_logs;
DROP POLICY IF EXISTS "activity_logs_admin_select" ON activity_logs;
DROP POLICY IF EXISTS "p_activity_logs_insert" ON activity_logs;
DROP POLICY IF EXISTS "p_activity_logs_select" ON activity_logs;
DROP POLICY IF EXISTS "Public reads settings" ON system_settings;
DROP POLICY IF EXISTS "Admins full access settings" ON system_settings;
DROP POLICY IF EXISTS "system_settings_public_read" ON system_settings;
DROP POLICY IF EXISTS "system_settings_admin_write" ON system_settings;
DROP POLICY IF EXISTS "p_settings_read" ON system_settings;
DROP POLICY IF EXISTS "p_settings_write" ON system_settings;
DROP POLICY IF EXISTS "Public reads categories" ON global_categories;
DROP POLICY IF EXISTS "Admins full access categories" ON global_categories;
DROP POLICY IF EXISTS "global_categories_public_read" ON global_categories;
DROP POLICY IF EXISTS "global_categories_admin_all" ON global_categories;
DROP POLICY IF EXISTS "p_categories_read" ON global_categories;
DROP POLICY IF EXISTS "p_categories_admin" ON global_categories;
DROP POLICY IF EXISTS "Admins full access notifications" ON sys_notifications;
DROP POLICY IF EXISTS "sys_notifications_admin_all" ON sys_notifications;
DROP POLICY IF EXISTS "p_notifications_admin" ON sys_notifications;
DROP POLICY IF EXISTS "Admins insert logs" ON admin_audit_logs;
DROP POLICY IF EXISTS "Admins select logs" ON admin_audit_logs;
DROP POLICY IF EXISTS "Admins manage audit logs" ON admin_audit_logs;
DROP POLICY IF EXISTS "admin_audit_logs_all" ON admin_audit_logs;
DROP POLICY IF EXISTS "p_audit_logs_admin" ON admin_audit_logs;

-- PASO 2: Crear funciones sin recursion
CREATE OR REPLACE FUNCTION public.is_admin(uid UUID DEFAULT auth.uid())
RETURNS BOOLEAN LANGUAGE sql SECURITY DEFINER STABLE SET search_path = public AS $$
  SELECT COALESCE((SELECT is_admin FROM public.profiles WHERE id = uid LIMIT 1), FALSE);
$$;

CREATE OR REPLACE FUNCTION public.is_banned(uid UUID DEFAULT auth.uid())
RETURNS BOOLEAN LANGUAGE sql SECURITY DEFINER STABLE SET search_path = public AS $$
  SELECT COALESCE((SELECT is_banned FROM public.profiles WHERE id = uid LIMIT 1), FALSE);
$$;

GRANT EXECUTE ON FUNCTION public.is_admin(UUID) TO authenticated, anon;
GRANT EXECUTE ON FUNCTION public.is_banned(UUID) TO authenticated, anon;

-- PASO 3: Crear politicas nuevas
CREATE POLICY "p_profiles_select" ON profiles FOR SELECT USING (auth.uid() = id OR public.is_admin(auth.uid()));
CREATE POLICY "p_profiles_update" ON profiles FOR UPDATE USING (auth.uid() = id OR public.is_admin(auth.uid()));
CREATE POLICY "p_profiles_insert" ON profiles FOR INSERT WITH CHECK (auth.uid() = id);
CREATE POLICY "p_transactions" ON transactions FOR ALL USING (auth.uid() = user_id AND NOT public.is_banned(auth.uid()));
CREATE POLICY "p_savings_goals" ON savings_goals FOR ALL USING (auth.uid() = user_id AND NOT public.is_banned(auth.uid()));
CREATE POLICY "p_debts" ON debts FOR ALL USING (auth.uid() = user_id AND NOT public.is_banned(auth.uid()));
CREATE POLICY "p_savings_rule" ON savings_rule FOR ALL USING (auth.uid() = user_id AND NOT public.is_banned(auth.uid()));
CREATE POLICY "p_activity_logs_insert" ON activity_logs FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "p_activity_logs_select" ON activity_logs FOR SELECT USING (public.is_admin(auth.uid()));
CREATE POLICY "p_settings_read" ON system_settings FOR SELECT USING (TRUE);
CREATE POLICY "p_settings_write" ON system_settings FOR ALL USING (public.is_admin(auth.uid()));
CREATE POLICY "p_categories_read" ON global_categories FOR SELECT USING (is_active = TRUE);
CREATE POLICY "p_categories_admin" ON global_categories FOR ALL USING (public.is_admin(auth.uid()));
CREATE POLICY "p_notifications_admin" ON sys_notifications FOR ALL USING (public.is_admin(auth.uid()));
CREATE POLICY "p_audit_logs_admin" ON admin_audit_logs FOR ALL USING (public.is_admin(auth.uid()));
