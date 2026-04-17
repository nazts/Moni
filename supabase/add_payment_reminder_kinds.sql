-- =========================================
-- Moni - Expandir tipos de payment_reminders
-- Agrega: subscription, payment
-- =========================================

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
