-- No applicant accounts: applicants are identified by a 10-digit reference number + surname.
alter table public.applications alter column user_id drop not null;
alter table public.applications add column if not exists contact_email text;
alter table public.transcript_requests alter column user_id drop not null;
alter table public.transcript_requests add column if not exists contact_email text;
alter table public.payments alter column user_id drop not null;
alter table public.payments add column if not exists payer_email text;
alter table public.notifications alter column user_id drop not null;

create or replace function public.applications_before_write()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.ref_number is null then
    loop
      new.ref_number := (1000000000 + floor(random() * 9000000000))::bigint::text;
      exit when not exists (select 1 from public.applications a where a.ref_number = new.ref_number);
    end loop;
  end if;
  -- The login surname is fixed when the application is created, so editing the form never locks the applicant out.
  if tg_op = 'INSERT' or new.surname_norm is null then
    new.surname_norm := lower(trim(coalesce(new.form_data->>'surname','')));
  end if;
  new.updated_at := now();
  return new;
end $$;
