-- Accounts module migration for Moni
-- Run this script on existing databases.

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

ALTER TABLE accounts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can only access their own accounts" ON accounts;
DROP POLICY IF EXISTS "accounts_all" ON accounts;

CREATE POLICY "accounts_all"
  ON accounts FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);
