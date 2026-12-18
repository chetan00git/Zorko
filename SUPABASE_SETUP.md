# Supabase Setup Guide — House of Flavours

This document explains how to set up, migrate, secure, and verify the Supabase PostgreSQL, Authentication, and Storage foundation for **House of Flavours**.

---

## 1. Create a Supabase Project

1. Sign in to [Supabase](https://supabase.com/dashboard) and click **New Project**.
2. Choose your organization, set a project name (for example, `house-of-flavours`), select the nearest region (e.g., `ap-south-1` Mumbai), and generate a strong database password.
3. Wait for the database provisioning to finish.

---

## 2. Keys: Public vs. Secret

Never place secret keys in client-side code or `VITE_*` variables.

| Key / Variable | Visibility | Where It Goes |
| :--- | :--- | :--- |
| `VITE_SUPABASE_URL` | **Public** | `.env.local` and Cloudflare Pages client build env |
| `VITE_SUPABASE_ANON_KEY` (or Publishable Key) | **Public** (enforced by RLS) | `.env.local` and Cloudflare Pages client build env |
| `SUPABASE_SERVICE_ROLE_KEY` (or Secret Key) | **STRICTLY SECRET** (bypasses RLS) | Supabase Edge Function / server secrets only — **never** in Vite or frontend code |
| Database password / JWT secret | **STRICTLY SECRET** | Password manager / CI deploy secrets only |

---

## 3. Configure Environment Variables

Copy `.env.example` to `.env.local` (already git-ignored) and fill in your project values:

```sh
cp .env.example .env.local
```

Edit `.env.local`:

```env
VITE_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
VITE_SUPABASE_ANON_KEY=YOUR_SUPABASE_PUBLISHABLE_OR_ANON_KEY
```

For production deployments on **Cloudflare Pages**, add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` under **Settings → Environment variables**.

---

## 4. Local Development Setup

Ensure **Docker** and the **Supabase CLI** are installed, then start the local stack:

```sh
supabase start
```

Inspect local URLs and keys:

```sh
supabase status
```

Apply all migrations and load the demo seed data (`supabase/seed.sql`) cleanly:

```sh
supabase db reset
```

> **Note:** `supabase/seed.sql` contains **demo/testing records only** (clearly prefixed with `[DEMO]`). Replace them with verified House of Flavours dishes and prices via an authorized admin account before going live.

---

## 5. Apply Migrations to Hosted Supabase

Link your local workspace to your hosted Supabase project and push the version-controlled migrations in `supabase/migrations/`:

```sh
supabase login
supabase link --project-ref YOUR_PROJECT_REF
supabase db push
```

Migration order:
1. `202612180001_enums_and_helpers.sql` — domain enums and `set_updated_at()` trigger function.
2. `202612180002_core_tables_and_indexes.sql` — 13 application tables, `numeric(10, 2)` money columns, constraints, and indexes.
3. `202612180003_auth_and_audit_triggers.sql` — role helper functions, `auth.users` signup trigger (`role = 'customer'`), role-escalation guard, column-level order update guard, and `order_status_history` audit trigger.
4. `202612180004_rls_policies.sql` — enables RLS and enforces least-privilege policies on all 13 tables.
5. `202612180005_storage_menu_images.sql` — creates the `menu-images` Storage bucket and policies.

---

## 6. Storage Configuration (`menu-images`)

Migration `202612180005_storage_menu_images.sql` automatically provisions the `menu-images` bucket:
- **Public read (`SELECT`)**: Enabled so visitors can view dish photos on the storefront.
- **Authenticated write (`INSERT`, `UPDATE`, `DELETE`)**: Restricted strictly to `admin` and `manager` profiles via `public.is_admin_or_manager()`.
- **Validation**: Maximum file size `5 MB` (`5242880` bytes) and MIME types restricted to `image/jpeg`, `image/png`, `image/webp`, and `image/avif`.

Verify this in **Supabase Dashboard → Storage → `menu-images`** after running `supabase db push`.

---

## 7. Create the First Admin Securely

Clients cannot assign themselves `admin` or staff roles on signup (`handle_new_user()` always sets `role = 'customer'`, and `trg_profiles_prevent_role_change` blocks non-admin role updates).

To promote the initial owner account:

1. Create the owner account through Supabase Auth (**Authentication → Users → Add user**, or sign up normally in the app).
2. Copy the user's UUID from **Authentication → Users** (or look it up by email).
3. In the **Supabase SQL Editor** (which runs as a privileged DB owner), promote that single user:

```sql
UPDATE public.profiles
SET role = 'admin',
    full_name = 'Owner Name'
WHERE id = 'REPLACE_WITH_USER_UUID';
```

4. Never embed admin passwords or `service_role` keys in client code to automate promotion. Once the first `admin` exists, that admin can promote `manager`, `kitchen_staff`, or `waiter` accounts via authenticated admin workflows.

---

## 8. Testing Row Level Security (RLS) Policies

Always verify RLS as actual `anon` and `authenticated` roles (never rely only on the SQL Editor superuser role, which bypasses RLS).

Example verification inside a rolled-back transaction (`psql` or local Supabase container):

```sql
BEGIN;

-- 1. Simulate anonymous visitor
SET LOCAL ROLE anon;
SELECT count(*) FROM public.categories;         -- Allowed (active categories only)
SELECT count(*) FROM public.orders;             -- Must return 0 rows
-- INSERT INTO public.orders (...) VALUES (...); -- Must fail with RLS error

-- 2. Simulate authenticated customer
RESET ROLE;
SET LOCAL ROLE authenticated;
SELECT set_config(
  'request.jwt.claims',
  '{"sub":"00000000-0000-4000-8000-000000000099","role":"authenticated"}',
  true
);
-- Verify customer cannot update own role to 'admin' or read other customers' orders.

ROLLBACK;
```

Confirm specifically that:
- `anon` and `customer` cannot read `orders`, `order_items`, `restaurant_tables`, or `waiter_calls` belonging to the restaurant or other customers.
- `anon` and `customer` cannot `INSERT` orders or mark `payment_status = 'paid'`.
- `customer` cannot update `profiles.role` to `'admin'` or `'manager'`.
- `kitchen_staff` cannot edit `menu_items`, `menu_variants.price`, `orders.total_amount`, or `orders.payment_status`.
- `waiter` cannot edit `menu_items`, `restaurant_settings`, or `home_delivery` orders.
- Only `admin` / `manager` can upload, update, or delete files in `storage.objects` for bucket `menu-images`.
