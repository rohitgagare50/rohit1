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

The original task pack contains **16 domain PDFs (one PDF per internship domain) plus one index PDF**. Each domain PDF already contains four progressive tasks. Do not split these into 64 separate PDF files.

1. Copy the 16 domain PDFs into `seed-assets/domain-pdfs/` in the project root. Keep the original filenames:
   - `Inskillo_android-development_internship_tasks.pdf`
   - `Inskillo_artificial-intelligence_internship_tasks.pdf`
   - `Inskillo_business-development_internship_tasks.pdf`
   - `Inskillo_cloud-computing_internship_tasks.pdf`
   - `Inskillo_content-writing_internship_tasks.pdf`
   - `Inskillo_cyber-security_internship_tasks.pdf`
   - `Inskillo_data-analytics_internship_tasks.pdf`
   - `Inskillo_data-science_internship_tasks.pdf`
   - `Inskillo_digital-marketing_internship_tasks.pdf`
   - `Inskillo_full-stack-development_internship_tasks.pdf`
   - `Inskillo_graphic-design_internship_tasks.pdf`
   - `Inskillo_java-development_internship_tasks.pdf`
   - `Inskillo_machine-learning_internship_tasks.pdf`
   - `Inskillo_python-development_internship_tasks.pdf`
   - `Inskillo_ui-ux-design_internship_tasks.pdf`
   - `Inskillo_web-development_internship_tasks.pdf`

2. In your local, git-ignored `.env` file, set `SUPABASE_URL` and the server-side `SUPABASE_SERVICE_ROLE_KEY` (or `SUPABASE_SECRET_KEY`). Never commit the real server-side key to GitHub or put it in browser code.
3. Run:

   ```bash
   node --env-file=.env scripts/seed-task-pdfs.mjs
   ```

The import script uploads **each domain PDF once** to the private `internship-files` bucket, then creates four task records (Task 01-04) that all point to that domain's PDF. Students download the domain PDF and complete only the relevant numbered task section. Each task has its own submission and review status.

### Assignment rules

- 1-month package: Task 01-02 (2 independently tracked tasks)
- 2-month package: Task 01-03 (3 independently tracked tasks)
- 3-month package: Task 01-04 (all 4 tasks)

The same domain PDF is used for all four task records; no PDF splitting or duplicate PDF files are required.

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
