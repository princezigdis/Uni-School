-- Slip (photocard) costs 5,000; generating a receipt costs 2,000. Records form phone + WhatsApp flag.
alter table public.applications add column if not exists slip_unlocked boolean not null default false;
alter table public.payments add column if not exists for_payment_id uuid references public.payments(id);
alter table public.transcript_requests add column if not exists contact_phone text;
alter table public.transcript_requests add column if not exists phone_is_whatsapp boolean not null default false;

do $$ declare c text; begin
  select conname into c from pg_constraint where conrelid='public.payments'::regclass and contype='c' and pg_get_constraintdef(oid) like '%entity_type%';
  if c is not null then execute format('alter table public.payments drop constraint %I', c); end if;
end $$;
alter table public.payments add constraint payments_entity_type_check check (entity_type in ('application','transcript','edit_fee','slip','receipt'));

insert into public.fee_items(code,name,description,category,amount_naira)
values ('FEE_SLIP','Application slip / photocard','Unlocks the printable application slip','other',5000),
       ('FEE_RECEIPT','Payment receipt','Generate an official payment receipt','other',2000)
on conflict (code) do nothing;
