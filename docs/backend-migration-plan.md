# Backend Migration Plan (Supabase -> Kotlin + Python)

## Scope
- Keep current React + Capacitor app behavior intact during migration.
- Introduce:
  - **Kotlin API** for synchronous business flows and auth-gated CRUD.
  - **Python worker API** for async/background workloads.

## Current functional contract inventory

### Auth (Supabase Auth)
- `supabase.auth.getSession`
- `supabase.auth.onAuthStateChange`
- `supabase.auth.signUp`
- `supabase.auth.signInWithPassword`
- `supabase.auth.signOut`
- `supabase.auth.updateUser`
- `supabase.auth.resetPasswordForEmail`

### RPC
- `update_last_seen`
- `admin_get_all_profiles`
- `admin_toggle_ban`

### Tables accessed directly from frontend
- `profiles`
- `transactions`
- `accounts`
- `debts`
- `payment_reminders`
- `savings_goals`
- `savings_rule`
- `monthly_budgets`
- `sys_notifications`

## Target API surface (phase-by-phase)

### Kotlin API (primary)
- `GET /v1/health`
- `GET /v1/auth/session`
- `GET /v1/profiles/me`
- `PATCH /v1/profiles/me`
- `GET /v1/transactions`
- `GET /v1/accounts`
- `GET /v1/debts`
- `GET /v1/savings-goals`
- `GET /v1/payment-reminders`
- `POST /v1/admin/toggle-ban`
- `POST /v1/admin/feature-locks`

### Python worker API (async)
- `GET /health`
- `POST /v1/jobs/push-notifications`
- `POST /v1/jobs/analytics/rebuild`
- `POST /v1/jobs/offline-queue/replay`

## Transitional compatibility strategy
1. Keep Supabase as source of truth initially.
2. Move reads/writes module-by-module behind Kotlin API endpoints.
3. Keep RLS-equivalent checks in Kotlin service before DB access.
4. Offload heavy/non-blocking operations to Python jobs.
5. Migrate frontend calls from `supabase.*` to HTTP client incrementally.

## Rollout checkpoints
1. Kotlin/Python scaffolding deployed in staging.
2. Auth/session endpoint parity validated.
3. Dashboard + transactions migrated and validated.
4. Admin flows and background jobs migrated.
5. Supabase direct frontend dependency removed.
