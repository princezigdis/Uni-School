-- New application type: Human Resources Development Centre (HRDC) diploma programmes.
do $$ declare c text; begin
  select conname into c from pg_constraint where conrelid='public.programs'::regclass and contype='c' and pg_get_constraintdef(oid) like '%category%';
  if c is not null then execute format('alter table public.programs drop constraint %I', c); end if;
end $$;
alter table public.programs add constraint programs_category_check check (category in ('UTME','DE','PG_PGD','PG_MSC','PG_PRO','PG_PHD','ICE','DLI','JUPEB','CERT','HRDC'));
insert into public.form_schemas(program_category, steps_json) select 'HRDC', steps_json from public.form_schemas where program_category='CERT' on conflict (program_category) do nothing;
