# UNIGATE — Uni School Admissions & Records Portal

A mobile-first Nigerian university admissions, programme-query and academic-records platform.

- **Applicant portal** (`apps/portal`): browse programmes, check eligibility, apply, pay with Paystack, track status, print photocard slip and receipt, request transcripts and other records.
- **Admin Command Center** (`apps/admin`): review applications, process records requests, watch the Paystack ledger, and control branding, fees, forms, programmes and staff without code changes.
- **One Supabase project** (Postgres, Auth, private Storage, RLS) shared by both apps.

> ## Hosting: GitHub Pages cannot run this
> GitHub only hosts static files. UNIGATE needs server code (Paystack webhooks, signed uploads, server actions), so deploy both apps on **Vercel** (free Hobby plan is fine to start). GitHub stores the code; Vercel runs it.

## Architecture

```
apps/portal        Next.js 15 (public site + applicant area + API routes + Paystack webhook)
apps/admin         Next.js 15 (staff only, server actions, MFA, audit log)
packages/shared    Types, eligibility engine, form validation, RBAC matrix, CSV/email helpers
packages/payments  Paystack client, HMAC verification, idempotent settlement
packages/ui        Tailwind preset, styles, DynamicForm, FileField (image compression)
packages/db        SQL migrations (already applied to the Supabase project)
```

Key design rules:

- **Server-authoritative money.** Prices come from `fee_items`. The browser never sends an amount.
- **Webhook first.** `charge.success` is verified with HMAC-SHA512 over the raw body, stored in `webhook_events` for idempotency, then settled with a compare-and-set update. Amount and currency are checked against what we stored. The callback page only polls and verifies; it never trusts the redirect.
- **RLS everywhere.** Applicants can read only their own rows and can edit only form data while a file is in an editable state. Status, payment and review columns are not writable by applicants (column grants). Webhook events, admin users and audit logs have no policies, so only the service role can reach them.
- **Private documents.** Uploads go to a private bucket through signed upload URLs. The server checks real stored size and mime type, and viewing uses 5-minute signed URLs.
- **Admin separation.** Separate app, separate cookie (`__admin_session`, SameSite Strict, 8 h), RBAC, optional TOTP 2FA (default on) and optional IP allow-list. Every sensitive change writes to `audit_logs`.
- **Admin uses server actions** instead of a REST API. Same checks (`requireArea`, `audit`), fewer public endpoints.
- **Live config.** Branding, banners, fees, programmes and forms are read from the database and cached for 60 s. Admin saves call the portal's `/api/revalidate` to refresh immediately.

## Features

Applicants
- Programme browser with category filters, details drawer and an **eligibility checker** (green / amber / red, merges two O'Level sittings)
- Multi-step dynamic application form per category (UTME, Direct Entry, Diploma, HND, PGD, Masters, PhD, etc.), autosave, resume later
- Browser-side image compression, secure uploads, document status feedback
- Paystack payment, retry, auto-verification, receipt, QR-verified photocard slip with PAID stamp
- Status tracker (public, masked) and public QR verification page
- Dashboard with notifications, action-required fixes, resubmission, paid edit-unlock
- Transcript and records module: 9 services, delivery options, courier tracking
- Referee request links for postgraduate programmes
- Email (Resend, optional), forgot password, magic link, mobile-first and accessible UI

Staff
- Dashboard: KPIs, 30-day revenue chart, revenue by category, funnel, webhook feed
- Applications: search, filters, document inspector, approve / flag per document, review decisions, unlock edits, CSV and ZIP export
- Records hub: status, courier and tracking, PDF upload, applicant notification
- Paystack ledger: filters, payload view, re-verify against Paystack, CSV export
- Programme manager with eligibility-rules JSON, quotas, open/close dates
- Branding (logo, favicon, hero, colours, fonts, contacts, maintenance mode), banners, fees, FAQs, admission sessions
- Visual **form builder** with raw JSON mode
- Staff and roles (super admin, admissions, records, finance, auditor), 2FA reset, audit logs

## Setup

1. **Supabase**: the schema, RLS policies, buckets and seed data are already applied to the project. If you ever need to rebuild a fresh project, run `packages/db/migrations/0001` to `0004` in order in the SQL editor.
2. **Install and run locally**
   ```bash
   cp .env.example apps/portal/.env.local   # and apps/admin/.env.local
   npm install
   npm run dev:portal    # http://localhost:3000
   npm run dev:admin     # run with: PORT=3001 npm run dev:admin
   ```
3. **Checks**: `npm test`, `npm run typecheck`, `npm run build`.

## Deploy on Vercel

Create **two** Vercel projects from this repo:

| Project | Root directory | Domain |
|---|---|---|
| portal | `apps/portal` | your public domain |
| admin | `apps/admin` | `admin.` subdomain |

For both: framework Next.js, enable "Include files outside the root directory", Node 22. Add the env vars from `.env.example` (service-role key and Paystack keys as **server** variables only).

**Paystack dashboard → Settings → API & Webhooks**
- Webhook URL: `https://YOUR-PORTAL-DOMAIN/api/webhooks/paystack`
- Callback URL: `https://YOUR-PORTAL-DOMAIN/payment/callback`
- Start with test keys. Switch to live keys only after the checklist below passes.

**Supabase → Authentication → URL Configuration**: set Site URL to the portal domain and add `https://PORTAL/auth/callback` and `https://ADMIN/login` to the redirect list.

### First super admin
1. Supabase → Authentication → Users → add the user (email + password you choose).
2. Run in the SQL editor:
   ```sql
   insert into admin_users (email, full_name, role)
   values ('you@school.edu.ng', 'Your Name', 'super_admin');
   ```
3. Sign in at the admin URL. You will be asked to set up an authenticator app. After that, invite other staff from **Settings → Staff**.

## Known limits

- **Rate limiting is in memory per server instance.** Fine for a start; for a strict shared limit add Upstash Redis or Vercel KV.
- Emails are skipped until `RESEND_API_KEY` and `EMAIL_FROM` are set.
- ZIP export is capped at 200 applications per download.

## Go-live checklist

- [ ] Test payment succeeds, webhook marks the application submitted, receipt and slip open
- [ ] Failed / abandoned payment can be retried and re-verified from the admin ledger
- [ ] Applicant A cannot open applicant B's application or documents
- [ ] Webhook with a bad signature returns 401
- [ ] Changing a fee in admin changes the price on the next payment
- [ ] Branding change appears on the public site within seconds
- [ ] Staff roles only see their areas; audit log records changes
- [ ] Service-role key exists only in Vercel server env vars

## License

MIT
