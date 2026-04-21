-- Adds currency support per account and per transaction.
-- Run this migration on existing databases.

ALTER TABLE accounts
  ADD COLUMN IF NOT EXISTS currency_code TEXT NOT NULL DEFAULT 'DOP';

ALTER TABLE transactions
  ADD COLUMN IF NOT EXISTS currency_code TEXT NOT NULL DEFAULT 'DOP';

-- Backfill transaction currency from linked account when available.
UPDATE transactions t
SET currency_code = a.currency_code
FROM accounts a
WHERE t.account_id = a.id
  AND (t.currency_code IS NULL OR t.currency_code = 'DOP');

-- Ensure account currency is propagated in future reporting consistency.
CREATE INDEX IF NOT EXISTS idx_accounts_currency_code ON accounts(currency_code);
CREATE INDEX IF NOT EXISTS idx_transactions_currency_code ON transactions(currency_code);
