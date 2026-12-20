-- Row Level Security, grants and storage buckets.
-- NOTE: this project has "grant API access automatically" OFF, so every grant is explicit.

alter table public.site_settings enable row level security;
alter table public.banners enable row level security;
alter table public.fee_items enable row level security;
alter table public.admission_sessions enable row level security;
alter table public.programs enable row level security;
alter table public.form_schemas enable row level security;
alter table public.applications enable row level security;
alter table public.transcript_requests enable row level security;
alter table public.application_documents enable row level security;
alter table public.payments enable row level security;
alter table public.webhook_events enable row level security;
alter table public.admin_users enable row level security;
alter table public.audit_logs enable row level security;
alter table public.referee_requests enable row level security;
alter table public.notifications enable row level security;
alter table public.faqs enable row level security;

-- Public read-only content
create policy "public_read_settings" on public.site_settings for select to anon, authenticated using (true);
create policy "public_read_banners" on public.banners for select to anon, authenticated
  using (is_active and (starts_at is null or starts_at <= now()) and (ends_at is null or ends_at >= now()));
create policy "public_read_fees" on public.fee_items for select to anon, authenticated using (is_active);
create policy "public_read_sessions" on public.admission_sessions for select to anon, authenticated using (is_active);
create policy "public_read_programs" on public.programs for select to anon, authenticated using (is_active);
create policy "public_read_form_schemas" on public.form_schemas for select to anon, authenticated using (true);
create policy "public_read_faqs" on public.faqs for select to anon, authenticated using (is_active);

-- Applicants: own applications only
create policy "applicant_select_own_apps" on public.applications for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "applicant_insert_own_apps" on public.applications for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "applicant_update_own_editable_apps" on public.applications for update to authenticated
  using ((select auth.uid()) = user_id
         and (status in ('draft','awaiting_payment','action_required') or edit_unlocked = true))
  with check ((select auth.uid()) = user_id);

create policy "applicant_select_own_docs" on public.application_documents for select to authenticated
  using (
    exists (select 1 from public.applications a where a.id = application_documents.application_id and a.user_id = (select auth.uid()))
    or exists (select 1 from public.transcript_requests t where t.id = application_documents.transcript_id and t.user_id = (select auth.uid()))
  );
create policy "applicant_select_own_transcripts" on public.transcript_requests for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "applicant_select_own_payments" on public.payments for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "applicant_select_own_referees" on public.referee_requests for select to authenticated
  using (exists (select 1 from public.applications a where a.id = referee_requests.application_id and a.user_id = (select auth.uid())));
create policy "user_select_own_notifications" on public.notifications for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "user_update_own_notifications" on public.notifications for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- webhook_events, admin_users, audit_logs: RLS on, no policies => service role only.

-- Grants (column-level for applications so applicants cannot touch status/payment fields)
grant usage on schema public to anon, authenticated, service_role;
grant select on public.site_settings, public.banners, public.fee_items, public.admission_sessions,
  public.programs, public.form_schemas, public.faqs to anon, authenticated;
grant select on public.applications to authenticated;
grant insert (user_id, program_id, form_data) on public.applications to authenticated;
grant update (form_data) on public.applications to authenticated;
grant select on public.application_documents, public.transcript_requests, public.payments,
  public.referee_requests, public.notifications to authenticated;
grant update (read_at) on public.notifications to authenticated;
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;

-- Storage: private documents + public branding assets. Uploads go through server-signed URLs.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('unigate-documents-private', 'unigate-documents-private', false, 5242880,
    array['application/pdf','image/jpeg','image/png']),
  ('branding', 'branding', true, 3145728,
    array['image/jpeg','image/png','image/webp','image/svg+xml','image/x-icon','image/vnd.microsoft.icon'])
on conflict (id) do nothing;
