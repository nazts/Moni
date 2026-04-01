# Moni — Personal Finance App

A full-featured personal finance web application built with React 18, Vite, TailwindCSS, and Supabase.

## Features

- **Authentication** — Register/login with Supabase Auth; protected routes; session persistence
- **Dashboard** — Balance overview, monthly income/expenses, 50/30/20 rule preview, recent transactions
- **Transactions** — Add income & expense entries with category, description, and date; filter by type/category/date range; delete
- **Savings Goals** — Create goals with target amounts, track contributions, visual progress bars
- **Debts** — Track debts with creditor, due date, and overdue detection; mark as paid
- **Charts** — Expense breakdown (donut), monthly income vs expenses (bar), balance trend (line) via Recharts
- **Settings** — Customise 50/30/20 split (must sum to 100%), toggle dark/light theme, export monthly PDF report
- **PWA** — `manifest.json` + service worker for offline caching
- **Responsive** — Works on mobile (320 px+), tablet, and desktop

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React 18 + Vite |
| Styling | TailwindCSS 3 (dark/light via CSS variables) |
| Backend / Auth | Supabase |
| Charts | Recharts |
| PDF Export | jsPDF + jspdf-autotable |
| Routing | React Router DOM v6 |
| Icons | Lucide React |

## Getting Started

### 1. Clone & install

```bash
git clone <repo-url>
cd Moni
npm install
```

### 2. Configure Supabase

Copy `.env.example` to `.env` and fill in your project credentials:

```bash
cp .env.example .env
```

```env
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-key-here
```

### 3. Set up the database

Run the SQL in `supabase/schema.sql` in your Supabase project's **SQL Editor**. This creates the four tables (`transactions`, `savings_goals`, `debts`, `savings_rule`) and enables Row-Level Security policies.

### 4. Run locally

```bash
npm run dev
```

### 5. Build for production

```bash
npm run build
```

## Project Structure

```
src/
  components/
    layout/   # Navbar, Sidebar, Layout
    ui/       # Button, Input, Modal, Alert, Card, LoadingSpinner
  context/    # AuthContext, ThemeContext
  lib/        # supabase.js client
  pages/
    Auth/     # Login, Register
    Dashboard.jsx
    Transactions.jsx
    SavingsGoals.jsx
    Debts.jsx
    Charts.jsx
    Settings.jsx
supabase/
  schema.sql  # Database schema + RLS policies
public/
  manifest.json
  sw.js
```
