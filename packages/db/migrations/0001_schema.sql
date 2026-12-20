-- UNIGATE schema (Supabase / PostgreSQL)
create extension if not exists pgcrypto;

create sequence if not exists public.app_ref_seq;
create sequence if not exists public.rec_ref_seq;
create sequence if not exists public.pay_ref_seq;

create or replace function public.set_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin new.updated_at := now(); return new; end $$;

-- 1. Branding & global configuration (single row)
create table public.site_settings (
  id uuid primary key default gen_random_uuid(),
  singleton boolean not null default true unique check (singleton),
  site_name text not null default 'Uni School Admissions & Records Portal',
  short_name text not null default 'UNIGATE',
  tagline text default 'Simple, fast and verified applications',
  hero_title text default 'Your university journey starts here',
  hero_subtitle text default 'Check programme requirements, apply and pay securely from your phone.',
  footer_text text default 'All rights reserved.',
  logo_light_url text, logo_dark_url text, favicon_url text, hero_banner_url text,
  primary_color text default '#0F2A4A',
  accent_color text default '#0D9488',
  font_heading text default 'Plus Jakarta Sans',
  font_body text default 'Inter',
  support_email text, support_phone text, whatsapp_number text,
  social_links jsonb not null default '{}'::jsonb,
  maintenance_mode boolean default false,
  maintenance_message text default 'We are performing scheduled maintenance. Please check back shortly.',
  updated_at timestamptz default now(),
  updated_by uuid
);

-- 2. Announcement banners
create table public.banners (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  message text not null,
  cta_label text, cta_url text,
  style text not null default 'info' check (style in ('info','warning','success','danger')),
  is_active boolean not null default true,
  sort_order int not null default 0,
  starts_at timestamptz, ends_at timestamptz,
  created_at timestamptz default now()
);

-- 3. Fee items: the ONLY source of truth for what Paystack charges
create table public.fee_items (
  id uuid primary key default gen_random_uuid(),
  code text unique not null,
  name text not null,
  description text,
  category text not null default 'admission' check (category in ('admission','records','other')),
  amount_naira numeric(12,2) not null check (amount_naira >= 0),
  pass_gateway_fee boolean not null default false,
  is_active boolean not null default true,
  updated_at timestamptz default now()
);

-- 4. Admission sessions (drive the landing-page countdown)
create table public.admission_sessions (
  id uuid primary key default gen_random_uuid(),
  label text not null,
  opens_at timestamptz,
  closes_at timestamptz not null,
  is_active boolean not null default true,
  created_at timestamptz default now()
);

-- 5. Programmes
create table public.programs (
  id uuid primary key default gen_random_uuid(),
  code text unique not null,
  slug text unique not null,
  title text not null,
  category text not null check (category in ('UTME','DE','PG_PGD','PG_MSC','PG_PRO','PG_PHD','ICE','DLI','JUPEB','CERT')),
  faculty text not null,
  department text not null,
  study_modes text[] not null default array['Full-Time'],
  session_label text not null,
  fee_item_id uuid references public.fee_items(id),
  requirements_json jsonb not null default '{}'::jsonb,
  quota int,
  opens_at timestamptz, closes_at timestamptz,
  is_active boolean not null default true,
  created_at timestamptz default now()
);
create index idx_programs_category on public.programs(category);

-- 6. Dynamic form schemas (no-code form builder)
create table public.form_schemas (
  id uuid primary key default gen_random_uuid(),
  program_category text unique not null,
  steps_json jsonb not null,
  version int not null default 1,
  updated_at timestamptz default now()
);

-- 7. Applications
create table public.applications (
  id uuid primary key default gen_random_uuid(),
  ref_number text unique not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  program_id uuid references public.programs(id),
  status text not null default 'draft' check (status in
    ('draft','awaiting_payment','submitted','under_review','action_required','verified','admitted','rejected')),
  form_data jsonb not null default '{}'::jsonb,
  surname_norm text,
  review_note text,
  edit_unlocked boolean not null default false,
  payment_status text not null default 'unpaid' check (payment_status in ('unpaid','paid','refunded')),
  submitted_at timestamptz,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);
create index idx_applications_user_id on public.applications(user_id);
create index idx_applications_status on public.applications(status);
create index idx_applications_program_id on public.applications(program_id);

create or replace function public.applications_before_write()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.ref_number is null then
    new.ref_number := 'APP-' || to_char(now(),'YYYY') || '-' || lpad(nextval('public.app_ref_seq')::text, 6, '0');
  end if;
  new.surname_norm := lower(trim(coalesce(new.form_data->>'surname','')));
  new.updated_at := now();
  return new;
end $$;
create trigger trg_applications_before_write before insert or update on public.applications
  for each row execute function public.applications_before_write();

-- 8. Transcript & records requests
create table public.transcript_requests (
  id uuid primary key default gen_random_uuid(),
  ref_number text unique not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  service_code text not null,
  matric_number text not null,
  full_name text not null,
  surname_norm text,
  graduation_year int,
  faculty text, department text, programme text,
  destination_name text, destination_email text, destination_address text,
  recipient_phone text,
  delivery_method text,
  tracking_number text,
  courier text,
  generated_pdf_path text,
  status text not null default 'awaiting_payment' check (status in
    ('awaiting_payment','paid','verifying','preparing','signed','dispatched','delivered','rejected')),
  payment_status text not null default 'unpaid' check (payment_status in ('unpaid','paid','refunded')),
  details jsonb not null default '{}'::jsonb,
  admin_note text,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);
create index idx_transcripts_user on public.transcript_requests(user_id);
create index idx_transcripts_status on public.transcript_requests(status);

create or replace function public.transcripts_before_write()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.ref_number is null then
    new.ref_number := 'REC-' || to_char(now(),'YYYY') || '-' || lpad(nextval('public.rec_ref_seq')::text, 5, '0');
  end if;
  new.surname_norm := lower(trim(split_part(coalesce(new.full_name,''), ' ', 1)));
  new.updated_at := now();
  return new;
end $$;
create trigger trg_transcripts_before_write before insert or update on public.transcript_requests
  for each row execute function public.transcripts_before_write();

-- 9. Documents (belong to an application OR a records request)
create table public.application_documents (
  id uuid primary key default gen_random_uuid(),
  application_id uuid references public.applications(id) on delete cascade,
  transcript_id uuid references public.transcript_requests(id) on delete cascade,
  doc_type text not null,
  storage_path text not null,
  original_filename text,
  mime_type text not null,
  size_bytes int not null,
  verification_status text not null default 'pending' check (verification_status in ('pending','approved','flagged')),
  flag_reason text,
  uploaded_at timestamptz default now(),
  check (application_id is not null or transcript_id is not null)
);
create index idx_docs_application on public.application_documents(application_id);
create index idx_docs_transcript on public.application_documents(transcript_id);

-- 10. Payments (Paystack ledger)
create table public.payments (
  id uuid primary key default gen_random_uuid(),
  reference text unique not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  entity_type text not null check (entity_type in ('application','transcript','edit_fee')),
  entity_id uuid not null,
  fee_item_id uuid references public.fee_items(id),
  base_amount_kobo bigint not null,
  gateway_fee_kobo bigint not null default 0,
  amount_kobo bigint not null,
  currency text not null default 'NGN',
  status text not null default 'pending' check (status in ('pending','success','failed','abandoned','reversed')),
  channel text,
  paystack_metadata jsonb not null default '{}'::jsonb,
  paid_at timestamptz,
  created_at timestamptz default now()
);
create index idx_payments_status on public.payments(status);
create index idx_payments_user on public.payments(user_id);
create index idx_payments_entity on public.payments(entity_id);

-- 11. Webhook idempotency
create table public.webhook_events (
  id uuid primary key default gen_random_uuid(),
  provider text not null default 'paystack',
  event_type text not null,
  reference text not null,
  payload jsonb not null,
  processed_at timestamptz default now(),
  unique (provider, event_type, reference)
);

-- 12. Staff & audit
create table public.admin_users (
  id uuid primary key default gen_random_uuid(),
  user_id uuid unique references auth.users(id) on delete set null,
  email text unique not null,
  full_name text not null,
  role text not null check (role in ('super_admin','admissions_officer','records_officer','finance','auditor')),
  is_active boolean not null default true,
  created_at timestamptz default now()
);

create table public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  admin_id uuid references public.admin_users(id) on delete set null,
  admin_email text,
  action text not null,
  target_table text, target_id text,
  old_value jsonb, new_value jsonb,
  ip_address text,
  created_at timestamptz default now()
);
create index idx_audit_logs_created_at on public.audit_logs(created_at desc);

-- 13. Extras: referees, in-app notifications, FAQs
create table public.referee_requests (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null references public.applications(id) on delete cascade,
  referee_name text not null,
  referee_email text not null,
  institution text,
  token text unique not null default encode(gen_random_bytes(24),'hex'),
  response jsonb,
  submitted_at timestamptz,
  created_at timestamptz default now()
);
create index idx_referees_application on public.referee_requests(application_id);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  body text,
  link text,
  read_at timestamptz,
  created_at timestamptz default now()
);
create index idx_notifications_user on public.notifications(user_id, created_at desc);

create table public.faqs (
  id uuid primary key default gen_random_uuid(),
  question text not null,
  answer text not null,
  category text default 'General',
  sort_order int not null default 0,
  is_active boolean not null default true
);

-- updated_at triggers
create trigger trg_fee_items_updated before update on public.fee_items for each row execute function public.set_updated_at();
create trigger trg_site_settings_updated before update on public.site_settings for each row execute function public.set_updated_at();
create trigger trg_form_schemas_updated before update on public.form_schemas for each row execute function public.set_updated_at();
