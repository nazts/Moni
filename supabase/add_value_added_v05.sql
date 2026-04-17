-- =========================================
-- Moni v0.5 - Funcionalidades de Valor Añadido
-- 1) Presupuestos mensuales por categoria
-- 2) Recordatorios de pago
-- =========================================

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

ALTER TABLE monthly_budgets ENABLE ROW LEVEL SECURITY;
ALTER TABLE payment_reminders ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can only access their own monthly budgets" ON monthly_budgets;
DROP POLICY IF EXISTS "monthly_budgets_all" ON monthly_budgets;
DROP POLICY IF EXISTS "Users can only access their own payment reminders" ON payment_reminders;
DROP POLICY IF EXISTS "payment_reminders_all" ON payment_reminders;

CREATE POLICY "monthly_budgets_all"
  ON monthly_budgets FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "payment_reminders_all"
  ON payment_reminders FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Verificacion rapida
-- SELECT COUNT(*) FROM monthly_budgets;
-- SELECT COUNT(*) FROM payment_reminders;