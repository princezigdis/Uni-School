-- Store the applicant's own reference number on every payment, next to the Paystack payment reference.
alter table public.payments add column if not exists applicant_ref text;
update public.payments p set applicant_ref = a.ref_number from public.applications a where p.entity_id = a.id and p.entity_type in ('application','edit_fee','slip','receipt') and p.applicant_ref is null;
update public.payments p set applicant_ref = t.ref_number from public.transcript_requests t where p.entity_id = t.id and p.entity_type = 'transcript' and p.applicant_ref is null;
create index if not exists idx_payments_applicant_ref on public.payments(applicant_ref);
