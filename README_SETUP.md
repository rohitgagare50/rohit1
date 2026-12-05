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

## Import the 16 domain task PDFs

The supplied `seed-assets` folder contains **16 original domain PDFs (one per internship domain) plus one index PDF**. Each domain PDF already includes four tasks. The project also has a 64-row `task-manifest.json` that stores the four task titles and descriptions per domain. The older split files in `seed-assets/tasks/` are not required and are not used by the import script.

Keep these source files in the project:
- `seed-assets/task-manifest.json`
- All 16 PDFs in `seed-assets/source-packs/` (the index PDF is optional for the import)

Run from the project root after setting the server-side Supabase credentials in your local git-ignored `.env` file:

```bash
node --env-file=.env scripts/seed-task-pdfs.mjs
```

The script uploads each of the 16 domain PDFs **once** to the private `internship-files` bucket. It creates four task records per domain using the original task titles/descriptions from the manifest; all four records reference that same domain PDF. Student submissions and review statuses remain separate for each task entry.

### Assignment rules

- 1-month package: Tasks 01-02 (2 independently tracked tasks)
- 2-month package: Tasks 01-03 (3 independently tracked tasks)
- 3-month package: Tasks 01-04 (all 4 tasks)

There is no need to create or upload 64 separate PDFs.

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
