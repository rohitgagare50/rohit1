# Inskillo Technologies - Setup & Launch

This project is connected to the new Supabase project `inskillo-technologies`.

## Supabase project

- Project URL: `https://jtsusjeaespebjznzcwh.supabase.co`
- Project ref: `jtsusjeaespebjznzcwh`
- Region: `ap-south-1` (Mumbai)
- Frontend publishable key: already configured in `.env.example`

The database currently contains the 16 internship domains, three duration packages, student profiles, roles, enrollments, payments, task templates, assigned tasks, documents and training resources. All 10 application tables have RLS enabled. The `internship-files` Storage bucket is private.

## Run locally

1. Install Node.js 20 or newer.
2. Extract the project and open this folder in VS Code.
3. Copy `.env.example` to `.env` if no `.env` exists.
4. Keep the Supabase URL and publishable key already listed in `.env.example`.
5. In a terminal run:

   ```bash
   npm install
   npm run dev
   ```

6. Open the local URL shown by Vite (normally `http://localhost:3000`).

## Import all 64 internship assignments

The uploaded task pack contains **16 domain PDFs with four progressive assignments in each PDF**. Each assignment has been split into its own one-page task PDF. The source packs are preserved in `seed-assets/source-packs/` and the 64 individual assignment PDFs are in `seed-assets/tasks/<domain-slug>/`.

To upload the 64 task PDFs and create their `task_templates` rows:

1. In Supabase Dashboard, open Project Settings / API Keys and copy the server-side `service_role` key or a server-side Secret API key. Never use this key in browser code and never commit it to Git.
2. Put it only in your local, git-ignored `.env` file as one of:

   ```env
   SUPABASE_SERVICE_ROLE_KEY=your_server_side_key
   # Or use the newer server-side Secret API key:
   SUPABASE_SECRET_KEY=your_server_side_secret_key
   ```

3. Run:

   ```bash
   node --env-file=.env scripts/seed-task-pdfs.mjs
   ```

The script is safe to re-run: it upserts each task by domain and title, uploads to the private `internship-files` bucket, and backfills task assignments for existing active/completed enrollments.

### Assignment rules

- 1-month package: Tasks 01-02 (2 tasks)
- 2-month package: Tasks 01-03 (3 tasks)
- 3-month package: Tasks 01-04 (all 4 tasks)

The task packs describe the assignments as progressive and recommend completing the first two milestones before applied/capstone work. So shorter durations receive the first tasks in sequence. Students download and submit each assigned task separately.

## First admin account

1. Register using the email address that should own the Inskillo admin account.
2. Verify that email and sign in once.
3. In Supabase SQL Editor, run `supabase/bootstrap-admin.sql` after replacing the placeholder with the exact owner email:

   ```sql
   insert into public.user_roles (user_id, role)
   select id, 'admin'
   from auth.users
   where lower(email) = lower('your-admin-email@example.com')
   on conflict (user_id)
   do update set role = 'admin';
   ```

4. Sign out and sign in again, then open `/admin`.

Do not create a public admin-registration form. Admin privileges must only be granted from the trusted Supabase SQL Editor / server-side admin workflow.

## Cashfree Payment Gateway

The website code calls the deployed Supabase Edge Functions:

- `create-cashfree-order`
- `verify-cashfree-payment`
- `cashfree-webhook`

The Cashfree checkout SDK is loaded in the browser. Merchant secrets remain server-side.

In Supabase Dashboard > Edge Functions > Secrets, configure:

```env
CASHFREE_CLIENT_ID=your_cashfree_client_id
CASHFREE_CLIENT_SECRET=your_cashfree_client_secret
CASHFREE_ENV=sandbox
SITE_URL=http://localhost:3000
```

For production, set `CASHFREE_ENV=production` and set `SITE_URL` to the final HTTPS website domain.

Configure the Cashfree webhook URL in the Cashfree Merchant Dashboard:

`https://jtsusjeaespebjznzcwh.supabase.co/functions/v1/cashfree-webhook`

Enable the `PAYMENT_SUCCESS_WEBHOOK` event. The webhook verifies the HMAC signature against the raw body and the backend independently checks the Cashfree payment amount/status before activating an internship.

**Do not paste the Client Secret into source code, `.env` variables prefixed with `VITE_`, GitHub, or public chat.** Store it only in Supabase Edge Function Secrets.

The ChatGPT Cashfree connector can help inspect/manage the merchant account from ChatGPT. It does not automatically authorize the public website. The website needs its own Cashfree Client ID and Client Secret configured in Supabase Edge Function Secrets.

## Optional email delivery

The `send-email-notification` Edge Function is deployed. For email delivery, add these Edge Function secrets after configuring a Resend account and verified sender domain:

```env
RESEND_API_KEY=your_resend_api_key
EMAIL_FROM=Inskillo Technologies <notifications@your-verified-domain>
```

If these secrets are absent, the website must not claim that an email was sent. Issued documents remain available in the student's private dashboard.

## Documents

Only these three tracked document types are supported:

- Offer Letter
- Letter of Recommendation (LOR)
- Internship Certificate

Admin uploads/assigns documents manually. An Internship Certificate gets a unique certificate ID when issued. There is no separate Certificate of Completion document.

## Admin features

The `/admin` page provides student and enrollment views, payment records, task PDF library, task submission review, manual document issue, training uploads, domain management and editable package prices. New prices apply to future enrollments; existing payment amounts remain unchanged.

## Build and deploy

Run a production build before deployment:

```bash
npm run build
```

The project is a TanStack Start / Vite app. Choose a hosting target that supports the configured TanStack Start output. Set the same public Supabase URL and publishable key in the hosting provider's build environment. Do not add server-side service keys or Cashfree secrets to frontend build variables.

## Current deployment readiness

- Supabase database, RLS and private file bucket: created and checked.
- Four Edge Functions: deployed.
- 64 task PDFs: prepared in the repository; run the seed script to upload them into Supabase Storage.
- Cashfree live checkout: pending your merchant API credentials and sandbox test.
- First admin user: pending owner registration and role promotion.
- Email: pending optional Resend secrets.
- Public website deployment: not yet performed.

## Images

The supplied Inskillo logo is already used. The current design intentionally uses lightweight icons and CSS cards, so no extra images are required to run Phase 1. Optional domain-specific cover images may be uploaded later if you want photo-based cards; the site is usable without them.
