# LeoAxis Smart Lead Generation — Supabase Setup Guide

This directory contains the PostgreSQL schema and Row Level Security (RLS) migrations for the LeoAxis Smart Lead Generation platform.

## 1. Create a Supabase Project

1. Sign in to [https://supabase.com/dashboard](https://supabase.com/dashboard).
2. Click **New project**, select your organization, enter a project name (for example `leoaxis-smart-lead-gen`), set a strong database password, and choose your preferred region.
3. Wait for the PostgreSQL database to finish provisioning.

## 2. Obtain Your Project URL

1. Open your Supabase project dashboard.
2. Go to **Project Settings** → **API** (or **Data API**).
3. Copy the **Project URL** (`https://<your-project-ref>.supabase.co`).

## 3. Obtain Your Anon / Publishable Key

1. On the same **Project Settings** → **API** page, locate **Project API keys**.
2. Copy the **`anon` / `public`** (or **Publishable**) key.
3. **Security warning:** Never copy the **`service_role`** (secret) key into frontend `.env` files or React code. Only the public `anon` key belongs in `VITE_SUPABASE_ANON_KEY`.

## 4. Run SQL Migrations

You can run the migrations either via the Supabase SQL Editor or the Supabase CLI:

### Option A — Supabase SQL Editor
1. Open **SQL Editor** in your Supabase project dashboard.
2. Paste and run `supabase/migrations/202612060001_initial_schema.sql`.
3. Paste and run `supabase/migrations/202612060002_rls_policies.sql`.

### Option B — Supabase CLI
```bash
supabase link --project-ref <your-project-ref>
supabase db push
```

## 5. Configure Local Environment Variables

1. Copy `.env.example` in the project root to `.env.local`:
   ```bash
   cp .env.example .env.local
   ```
2. Fill in your actual values in `.env.local`:
   ```env
   VITE_SUPABASE_URL=https://<your-project-ref>.supabase.co
   VITE_SUPABASE_ANON_KEY=<your-anon-or-publishable-key>
   ```
3. Restart the Vite dev server (`npm run dev`) so Vite picks up the new `VITE_*` variables.
4. Never commit `.env` or `.env.local` (both are ignored in `.gitignore`).

## 6. Test the Connection

1. Start the app (`npm run dev`) and open `/dashboard` → **Settings** → **Integrations**.
2. Verify the **Supabase** card detects your configured environment URL (`Configured — sign-in required` until authentication is added in the next stage, or `Connected` once an authenticated workspace session is active).
3. In the Supabase Dashboard under **Table Editor** and **Authentication → Policies**, confirm all 8 tables (`profiles`, `workspaces`, `workspace_members`, `businesses`, `searches`, `outreach_activities`, `followups`, `activity_logs`) exist with **RLS Enabled**.
