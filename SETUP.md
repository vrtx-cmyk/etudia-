# Etudia — Setup, Web Push Reminders & Deployment Guide

## 1. Environment Variables

### Frontend (`.env` locally and Vercel Environment Variables)
Never put `SUPABASE_SERVICE_ROLE_KEY` or `VAPID_PRIVATE_KEY` in frontend env vars.

| Variable | Where | Description |
| --- | --- | --- |
| `VITE_SUPABASE_URL` | `.env` / Vercel | Your Supabase Project URL (`https://<PROJECT_REF>.supabase.co`) |
| `VITE_SUPABASE_ANON_KEY` | `.env` / Vercel | Your Supabase `anon` public key |
| `VITE_SITE_URL` | `.env` / Vercel | Production URL for auth confirmation redirects (`emailRedirectTo`), e.g. `https://your-app.vercel.app` |
| `VITE_ADMIN_WHATSAPP` | `.env` / Vercel | Admin WhatsApp number in international digits only (e.g. `212612345678`) |
| `VITE_PRICE_LABEL` | `.env` / Vercel | Displayed price label (e.g. `49 DH / an`) |
| `VITE_SCHOOL_YEAR_END` | `.env` / Vercel | End of school year date (`YYYY-MM-DD`, e.g. `2027-06-30`) |
| `VITE_VAPID_PUBLIC_KEY` | `.env` / Vercel | VAPID public key (base64url) for `pushManager.subscribe` |

### Supabase Edge Function Secrets (Server-side only)
`SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` are automatically injected into Supabase Edge Functions. You must set:

| Secret | Where | Description |
| --- | --- | --- |
| `VAPID_PUBLIC_KEY` | Supabase Secrets | Same VAPID public key (base64url) |
| `VAPID_PRIVATE_KEY` | Supabase Secrets | VAPID private key (base64url) — server-side only |
| `VAPID_SUBJECT` | Supabase Secrets | Contact URI, e.g. `mailto:contact@etudia.ma` |

Generate a VAPID key pair once with:
```bash
npx web-push generate-vapid-keys
```

---

## 2. Database Schema & RLS

1. Open your Supabase project -> **SQL Editor**.
2. Run [`supabase/schema.sql`](supabase/schema.sql) (sections 1–7).
   - Creates/migrates `profiles`, `subjects`, `tasks`, `exams`, `revision_items`, `exam_reminders_sent`, and `push_subscriptions` (`user_id`, `endpoint` unique, `p256dh`, `auth`, `created_at`) with RLS policies restricting `push_subscriptions` to `auth.uid() = user_id`.
   - Sets existing profiles to `status = 'approved'`; new signups default to `'pending'`.
   - Adds `is_admin()`, `is_approved_active()`, `guard_profile_restricted_columns()`, `admin_set_status()`, and `admin_list_users()`.
3. Make yourself an admin (run once in **SQL Editor**, replacing with your account email):
```sql
update public.profiles p
set is_admin = true,
    status = 'approved',
    approved_at = coalesce(p.approved_at, now())
from auth.users u
where u.id = p.id
  and u.email = 'your-email@example.com';
```

---

## 3. Deploy Edge Functions (`send-reminders` & `send-test-push`)

```bash
# 1. Log in and link your Supabase project
npx supabase login
npx supabase link --project-ref <YOUR_PROJECT_REF>

# 2. Set VAPID secrets (never put VAPID_PRIVATE_KEY in .env / frontend)
npx supabase secrets set VAPID_PUBLIC_KEY="<YOUR_VAPID_PUBLIC_KEY>"
npx supabase secrets set VAPID_PRIVATE_KEY="<YOUR_VAPID_PRIVATE_KEY>"
npx supabase secrets set VAPID_SUBJECT="mailto:contact@etudia.ma"

# 3. Deploy both functions
npx supabase functions deploy send-reminders
npx supabase functions deploy send-test-push
```

---

## 4. Test Web Push & `send-reminders`

### Test from the App
1. Build and serve the PWA (`npm run build && npm run preview` or open your deployed HTTPS Vercel URL; on iPhone, install the PWA to the Home Screen first via Share -> **Sur l'écran d'accueil**).
2. Open **Paramètres** (gear icon on **Aujourd'hui**), tap **Activer les notifications**, accept the permission prompt, then tap **Tester la notification**.

### Dry Run (`send-reminders`)
```bash
curl -X POST "https://<YOUR_PROJECT_REF>.supabase.co/functions/v1/send-reminders" \
  -H "Authorization: Bearer <YOUR_SUPABASE_SERVICE_ROLE_KEY>" \
  -H "Content-Type: application/json" \
  -d '{"dryRun": true}'
```

### Live Test (`send-reminders`)
1. Create a task whose `remind_at` is in the past (or edit `remind_at` in Supabase Table Editor to `now() - interval '1 minute'`), and/or an exam 1, 3, or 7 days from today (`Africa/Casablanca`).
2. Invoke without `dryRun`:
```bash
curl -X POST "https://<YOUR_PROJECT_REF>.supabase.co/functions/v1/send-reminders" \
  -H "Authorization: Bearer <YOUR_SUPABASE_SERVICE_ROLE_KEY>" \
  -H "Content-Type: application/json" \
  -d '{}'
```
3. Verify:
   - Your device receives the Web Push notification and tapping it opens/focuses Etudia.
   - `tasks.reminded_at` is populated (running again will not resend).
   - `exam_reminders_sent` has a row for `(exam_id, days_before)` (running again will skip with `already_sent`).
   - Any subscription returning HTTP `404` or `410` is automatically deleted from `push_subscriptions`.

---

## 5. Enable `pg_cron` + `pg_net`, Vault Secrets, and Schedule Every 15 Minutes

Run this SQL in **Supabase Dashboard -> SQL Editor** (replacing `<YOUR_PROJECT_REF>` and `<YOUR_SUPABASE_SERVICE_ROLE_KEY>`):

```sql
-- 1. Enable extensions
create extension if not exists pg_cron with schema extensions;
create extension if not exists pg_net with schema extensions;

-- 2. Store project URL and service role key in Supabase Vault
select vault.create_secret('https://<YOUR_PROJECT_REF>.supabase.co', 'lyoum_project_url');
select vault.create_secret('<YOUR_SUPABASE_SERVICE_ROLE_KEY>', 'lyoum_service_role_key');

-- 3. Schedule send-reminders every 15 minutes
select cron.schedule(
  'lyoum-send-reminders-every-15m',
  '*/15 * * * *',
  $$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name = 'lyoum_project_url') || '/functions/v1/send-reminders',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'lyoum_service_role_key')
    ),
    body := '{}'::jsonb
  );
  $$
);
```

---

## 6. Run Locally & Deploy to Vercel

### Local Development
```bash
cp .env.example .env
# Fill in VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY, VITE_VAPID_PUBLIC_KEY, etc.
npm install
npm test
npm run dev
```

### Deploy Frontend on Vercel
1. Push this repository to GitHub/GitLab/Bitbucket (ensure `.env` is ignored).
2. Import the project in **Vercel** -> Framework Preset: **Vite**.
3. Build command: `npm run build`, Output directory: `dist`.
4. Add Environment Variables in Vercel:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
   - `VITE_SITE_URL` (your Vercel production URL, e.g. `https://your-app.vercel.app`)
   - `VITE_ADMIN_WHATSAPP`
   - `VITE_PRICE_LABEL`
   - `VITE_SCHOOL_YEAR_END`
   - `VITE_VAPID_PUBLIC_KEY`
5. Deploy. On your phone (Safari on iOS or Chrome on Android), open the Vercel URL and choose **Add to Home Screen** / **Installer l'application** to install Etudia as a PWA.
