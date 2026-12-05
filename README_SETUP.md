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

The original task pack contains **16 domain PDFs (one PDF per internship domain) plus one index PDF**. Each domain PDF includes four tasks. The 64-row `task-manifest.json` stores the four task titles and descriptions per domain.

The original PDFs and manifest are bundled in one archive at:

`seed-assets/inskillo-domain-task-pdfs.zip`

The importer reads this ZIP directly; you do not need to extract it or create 64 separate PDFs.

After adding the ZIP to the project repository and cloning/downloading the updated project, configure the server-side credentials in your local git-ignored `.env` file, then run from the project root:

```bash
node --env-file=.env scripts/seed-task-pdfs.mjs
```

The script uploads each of the 16 domain PDFs **once** to the private `internship-files` bucket. It then creates four independently tracked task records per domain from the manifest; all four records reference the same domain PDF.

### Assignment rules

- 1-month package: Tasks 01-02 (2 independently tracked tasks)
- 2-month package: Tasks 01-03 (3 independently tracked tasks)
- 3-month package: Tasks 01-04 (all 4 tasks)

The index PDF is retained in the ZIP for reference but is not uploaded as a student task.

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

## Email/password login (no email verification)

This portal is configured for email + password login without a verification-email step. In the Supabase Dashboard, open **Authentication → Sign In / Providers → Email** and turn **Confirm email** OFF, then Save. This prevents signup confirmation emails and avoids the built-in hosted email confirmation rate limit.

Dashboard shortcut: https://supabase.com/dashboard/project/jtsusjeaespebjznzcwh/auth/providers

With confirmation disabled, Supabase treats the supplied email address as confirmed without proving ownership. Students must enter an email address they control because password recovery still depends on email. Keep password strength and the existing payment verification checks enabled. Payment activation continues to happen only after Cashfree server-side verification/webhook confirmation.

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

## Deploy on Render

This is a TanStack Start Node application (not a static-only site).

- Runtime: Node.js 24.22.1
- Build command: `npm ci --include=dev && npm run build`
- Start command: `npm start`
- Required Render environment: `NITRO_PRESET=render-com`, `HOST=0.0.0.0`
- Public Supabase values: `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`
- Server-side Supabase values for SSR: `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`

Do not add a Supabase service-role key or Cashfree Client Secret to the Render frontend/build variables. Cashfree credentials belong in Supabase Edge Function Secrets.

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
