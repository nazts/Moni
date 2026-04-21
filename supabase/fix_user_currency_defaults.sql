-- Align currency behavior with per-user preferences.
-- 1) Keep a safe global fallback (DOP) in system settings.
-- 2) Ensure each profile has app_preferences.currency set.

INSERT INTO system_settings (key, value)
VALUES ('default_currency', '"DOP"')
ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value;

UPDATE profiles
SET financial_profile = jsonb_set(
  COALESCE(financial_profile, '{}'::jsonb),
  '{app_preferences,currency}',
  to_jsonb(COALESCE(financial_profile->'app_preferences'->>'currency', 'DOP')),
  true
)
WHERE COALESCE(financial_profile->'app_preferences'->>'currency', '') = '';
