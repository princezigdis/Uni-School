# UNIGATE: Uni School Admissions & Records Portal

A mobile-first Nigerian university admissions, programme-query and academic-records portal. Applicants never create accounts: a **10-digit reference number** and their **surname** are all they need.

| App | Folder | Who uses it |
|---|---|---|
| **Applicant portal** | `apps/portal` | Applicants and alumni (public) |
| **Admin command center** | `apps/admin` | Staff only (email, password and authenticator code) |

Both apps share **one Supabase project** (Postgres, Auth, private Storage) and are deployed on **Vercel**. GitHub only stores the code. GitHub Pages cannot run this app because it needs server code.

---

## How an application works

1. **Start application.** The applicant chooses an application type and programme, then enters name, nationality, email and phone. HRDC applicants also enter a next of kin. Pressing **Continue** creates the application and shows a **10-digit reference number** with a **Copy** button. Nothing is emailed. The applicant is told to save the number.
2. **Pay the application fee** with Paystack (card, bank transfer or USSD). This can be done straight away, or later from **Pay application fees** by entering the reference number.
3. **Continue application.** The applicant enters the reference number and surname. An unpaid reference is sent to the payment page first. A paid one opens the full form.
4. **Fill the form.** Every field autosaves. The applicant uploads documents and submits.
5. **After submitting**, the applicant can:
   - unlock the printable **photocard / application slip** (₦5,000);
   - generate a **payment receipt** for any payment (₦2,000 each; the price shows only when the receipt button is tapped);
   - pay to **request one edit** (₦2,500).
6. Staff review the application in the admin site. If a document is flagged, the applicant fixes it from **Continue application**.

**HRDC applications** also need physical copies. The slip lists what to bring to the HRDC Secretariat within 6 weeks (2 photocopies each of the birth certificate, the academic credentials and the payment reference printout). Staff press **Mark physical copies received** in the admin site and the applicant sees it.

**Records and transcripts.** Alumni choose a service (official or student transcript, certified true copy, certificate request and others), enter their details and a phone number (with an optional "this is my WhatsApp number" tick), then choose how urgent it is and the latest date they need it. After that they upload documents and pay. They log in later with a `REC-…` reference and surname.

---

## Application types

UTME, Direct Entry, Postgraduate Diploma, Academic Master's, Professional Master's, M.Phil./Ph.D., Continuing Education (ICE), Distance Learning (DLI), Foundation/JUPEB, Certificate & Short Courses, and **Human Resources Development Centre (HRDC)**. Each type has its own fee, programme list and form, all editable in the admin site.

## Fees (all server-side, never taken from the browser)

Application fees live in the `fee_items` table. Two small fixed fees apply after submission: `FEE_SLIP` (₦5,000) and `FEE_RECEIPT` (₦2,000). HRDC's application fee is `FEE_HRDC` (₦25,000). Change any of them in **Admin → Fees**.

---

## Architecture

```
apps/portal        Next.js 15: public site, applicant pages, API routes, Paystack webhook
apps/admin         Next.js 15: staff only, server actions, 2FA, audit log
packages/shared    Types, eligibility engine, constants, RBAC matrix, helpers
packages/payments  Paystack client, HMAC verification, idempotent settlement
packages/ui        Tailwind preset, styles, dynamic form, image-compressing file field
packages/db        SQL migrations 0001 to 0010
```

Design rules:

- **No applicant accounts.** After a correct reference number and surname, the server sets a signed, httpOnly cookie (`__uni_session`, 14 days, up to 6 grants). All applicant server code uses the service-role client scoped to the granted record. Staff are the only Supabase Auth users.
- **Server-authoritative money.** The server picks the price. Paystack's `charge.success` webhook is verified with HMAC-SHA512 over the raw body, stored for idempotency, and settled with a compare-and-set update that checks amount and currency.
- **Private documents.** Uploads go to a private bucket through signed upload URLs. The server checks the real stored size and type. Viewing uses 5-minute signed URLs.
- **Admin separation.** Separate app and cookie (`__admin_session`, SameSite Strict, 8 hours), role-based access, authenticator-app 2FA (on by default) and an optional IP allow-list. Every sensitive change is written to `audit_logs`.
- **No email.** The system sends no email to anyone. `sendEmail` and the notification helpers are switched off unless `ALLOW_EMAIL=true`.
- **Live content.** Branding, banners, fees, programmes and forms are read from the database and cached for 60 seconds. The admin site purges the cache when you save.

## Admin features

Dashboard (revenue, funnel, webhook feed), applications (search, filters, document approve/flag, review decisions, unlock edits, physical-copies tracking, CSV and ZIP export), records hub (status, courier tracking, PDF upload), Paystack ledger (re-verify, CSV), programme manager, branding, banners, fees, FAQs, admission sessions, form builder, staff and roles, 2FA reset, audit logs.

---

## Run locally

```bash
cp .env.example apps/portal/.env.local      # and apps/admin/.env.local
npm install
npm run dev:portal                          # http://localhost:3000
PORT=3001 npm run dev:admin                 # http://localhost:3001
npm test && npm run typecheck && npm run build
```

## Environment variables (Vercel, both projects)

| Variable | Notes |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Public, safe for the browser |
| `SUPABASE_SERVICE_ROLE_KEY` | **Secret.** Server only. Also signs the applicant session cookie |
| `PAYSTACK_SECRET_KEY` | **Secret.** Start with a test key (`sk_test_…`) |
| `NEXT_PUBLIC_PORTAL_URL`, `NEXT_PUBLIC_ADMIN_URL` | The two public addresses |
| `REVALIDATE_SECRET` | Same value in both projects |
| `ADMIN_REQUIRE_2FA` | Admin only. `true` by default |

## Deploy

Create two Vercel projects from this repo (root `apps/portal` and `apps/admin`, framework Next.js, "Include files outside the root directory" on). Every push to `main` deploys both.

**Paystack dashboard, Settings, API & Webhooks**
- Webhook URL: `https://YOUR-PORTAL/api/webhooks/paystack`
- Callback URL: `https://YOUR-PORTAL/payment/callback`

**First admin:** create the user in Supabase (Authentication, Users), then run:

```sql
insert into admin_users (email, full_name, role) values ('you@school.edu.ng', 'Your Name', 'super_admin');
```

Sign in at the admin address and set up your authenticator app. If you forget the password or lose the authenticator, a Supabase project owner can reset them from the Supabase SQL editor.

## Known limits

- Rate limiting is in memory per server instance. For a strict shared limit, add Upstash Redis or Vercel KV.
- With email off, referees for postgraduate programmes are not sent their link automatically. Share it with them yourself.
- ZIP export is capped at 200 applications per download.

## Go-live checklist

- [ ] Paystack **live** key added and the webhook set
- [ ] A real test payment settles, unlocks the form, and the slip and receipt unlock when paid for
- [ ] A bad-signature webhook returns 401
- [ ] Reference A plus surname cannot open reference B
- [ ] Changing a fee in admin changes the next price
- [ ] Real school name, logo, banner photo and contact details set in Admin, Branding
- [ ] Service-role and Paystack secret keys exist only in Vercel server variables

## License

MIT
