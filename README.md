# Moni — Advanced Personal Finance SaaS

Moni is a professional, multi-tenant personal finance application built to help users seamlessly manage their financial lives. Featuring a modern tech stack (React 18 + Supabase), Moni combines ultra-responsive UI aesthetics with powerful deep-level mechanics like high-precision decimal storage, internationalization, global currency conversion, and rule-based budget forecasting.

## 🚀 Key Features

### 1. Smart Onboarding & Profile Customization
- **Multi-step Onboarding Wizard**: A beautifully animated modal process that gathers personal details, exact income flow (fixed/variable, exact payday frequencies), fixed expenses, and primary financial goals.
- **Dynamic 50/30/20 Budgeting**: The onboarding flow mathematically computes necessary funds against user income, suggesting personalized allocations and allowing custom interactive slider configurations.
- **Automated Entity Creation**: Sets up user goals and saving ratios automatically behind the scenes based on onboarding questionnaire results.

### 2. Multi-Language & Global Currency
- **Internationalization (i18n)**: Fully integrated translations for English & Spanish across the entire platform.
- **Currency Agnosticism**: Deep backend architecture powered by a `SettingsContext` that stores transactions in Base USD (High Precision `DECIMAL(16,6)`) while rendering everything locally according to user-selected native currencies and exchange rates.

### 3. Core Financial modules
- **Intelligent Dashboard**: Features a quick-action center, available balances, real-time "Tu Plan de Vida" budget allocation distributions, and recent interactive activity slices.
- **Income to Goal Mapping**: Seamlessly link sudden incomes or monthly salaries directly towards specific saving goals from the quick action modal.
- **Goal & Debt Control**: Complete tracking capabilities featuring target amounts, visual progress bars, due dates, overdue logic, and historical payment logs. 
- **Advanced Charts & Analytics**: Insightful data visualizations (Donuts, Line, Bar) powered by Recharts.

### 4. Admin & Security
- **Role-Based Access Control**: Dedicated `/admin` interface protected by granular Supabase privileges to manage global user states, monitor system transactions, and suspend accounts.
- **Row-Level Security (RLS)**: Highly secured Supabase database that isolates multi-tenant information per `user_id`.

### 5. UI/UX Design Excellence
- **Vibrant & Smooth Aesthetic**: iOS-inspired slide-down modals, mobile backdrop-blurs, customized Tailwind color tokens (Givry, Sisal, Matte Black).
- **Framer Motion Integration**: Wait-aware transitional animations ensuring visual cohesion across routing and conditional rendering.
- **Global Input Polish**: Native HTML number spinners have been completely neutralized across all browser engines (`-webkit-appearance` & `-moz-appearance`) for pure, clean box designs.
- **Responsive Mastery**: Absolute perfection from 320px mobile screens up to extreme ultrawide desktops.

---

## 🏗️ Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React 18 / Vite |
| Styling | TailwindCSS 3, Vanilla CSS Vars |
| Animations | Framer Motion |
| Backend & Auth | Supabase (PostgreSQL + GoTrue + RLS) |
| Localization | i18next + react-i18next |
| Charts | Recharts |
| Export Engine | jsPDF + jspdf-autotable |
| Icons | Lucide React |

---

## 🛠️ Getting Started

### 1. Clone & Install
```bash
git clone <repo-url>
cd Moni
npm install
```

### 2. Configure Environment Variables
Copy `.env.example` to `.env` and fill in your Supabase connection strings:
```bash
cp .env.example .env
```
```env
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-key-here
```

### 3. Setup Supabase Datastore
Run the provided highly optimized SQL files in your Supabase **SQL Editor**:
1. Execute `supabase/full_setup.sql` to initialize all Core tables (`profiles`, `transactions`, `savings_goals`, `debts`, `savings_rule`) and standard RLS policies.
2. Execute `supabase/fix_rls_recursion.sql` to apply the optimized non-recursive admin checks.
3. *Important:* Run the onboarding column upgrade: Let the onboarding script alter `profiles` with onboarding JSONB flags, `first_name`, and `last_name`.
4. Ensure the columns maintain precision `DECIMAL(16,6)` to avoid trailing fraction truncation.

### 4. Boot the Server
```bash
npm run dev
```

### 5. Production Build
```bash
npm run build
```

---

## 📂 Project Structure

```
src/
  components/
    layout/      # Dynamic Layout, Responsive MobileNav, Animated Sidebar
    onboarding/  # Multi-step OnboardingWizard engine
    ui/          # Reusable tokens (Button, Input, Alert, Modal, Spinners)
  context/       # AuthContext, ThemeContext, SettingsContext (Currency engine)
  lib/           # Supabase connection client
  pages/
    Admin/       # Global Admin Dashboard
    Auth/        # Login & Advanced Registration
    Dashboard.jsx
    Transactions.jsx
    SavingsGoals.jsx
    Debts.jsx
    Charts.jsx
    Settings.jsx
supabase/
  full_setup.sql
  fix_rls_recursion.sql
  add_onboarding.sql
```

---

## 📘 Change Log

- Full change history for the current release: [CHANGELOG.md](CHANGELOG.md)

## 🆕 Recent Updates (v0.3)

- Mobile UI rebalanced for consistent sizing across cards, buttons, inputs, modals, and navigation.
- Floating pickers added in sidebar:
  - Custom language picker (replaces native select).
  - Currency picker moved to portal overlay to avoid clipping in mobile menu.
- Dashboard and transactions improvements:
  - Goal-linked income is saved as goal contribution (without duplicating regular income).
  - Goal contribution tags and cleaner parsing/display in recent activity and transactions.
- Settings updates:
  - Personal info + security merged into one panel.
  - Password recovery via Supabase email flow.
  - 50/30/20 block marked as "Coming Soon" with blur and disabled interaction.
- Savings goals:
  - Delete action fixed.
  - Completed goals history added (local persistence).
- Mobile navigation polish:
  - Overflow fixes to prevent icon/animation bleed.
  - Smoother and less aggressive tab transition animation.
- Android APK icon update:
  - Adaptive launcher icon with an "M".
  - Day/night resources so icon colors switch automatically with phone theme.
- Android install/upgrade behavior:
  - Installing a newer APK will update the existing app automatically (no uninstall required).
  - Requirement: keep the same `applicationId` and increase `versionCode` on each release.

For full technical detail by file/module, see [CHANGELOG.md](CHANGELOG.md).
