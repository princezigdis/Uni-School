-- New application type: University of Lagos Business School (ULBS)
do $$ declare c text; begin
  select conname into c from pg_constraint where conrelid='public.programs'::regclass and contype='c' and pg_get_constraintdef(oid) like '%category%';
  if c is not null then execute format('alter table public.programs drop constraint %I', c); end if;
end $$;
alter table public.programs add constraint programs_category_check check (category in ('UTME','DE','PG_PGD','PG_MSC','PG_PRO','PG_PHD','ICE','DLI','JUPEB','CERT','HRDC','IMS','ULBS'));
insert into public.form_schemas(program_category, steps_json) select 'ULBS', steps_json from public.form_schemas where program_category='PG_PRO' on conflict (program_category) do nothing;
insert into public.fee_items(code,name,description,category,amount_naira) values ('FEE_ULBS','University of Lagos Business School (ULBS) Form','ULBS programmes application','admission',45000) on conflict (code) do nothing;
insert into public.programs(code,slug,title,category,faculty,department,study_modes,session_label,fee_item_id,requirements_json,quota,is_active)
select 'ULBS-'||lpad(v.n::text,3,'0'),'ulbs-'||trim(both '-' from regexp_replace(lower(v.title),'[^a-z0-9]+','-','g')),v.title,'ULBS','University of Lagos Business School','Business School Programmes',array['Full-Time','Part-Time'],'2026/2027',(select id from public.fee_items where code='FEE_ULBS'),'{"referees":2}'::jsonb,null,true
from (values
(1,'Master of Business Administration'),(2,'Executive Master of Business Administration'),(3,'Master of Public Health'),(4,'Executive Master of Non-Interest Finance'),(5,'Executive Master of Public Administration (EMPA)'),(6,'Master of Interior Design'),(7,'Master of Health Logistics and Supply Chain Management'),(8,'Master of Strategic Project Management'),(9,'Master of Urban Logistics and Transport Management'),(10,'Doctor of Urban Logistics and Transport Management (DULTM)'),(11,'Doctor of Entrepreneurship Development'),(12,'Executive Master of Entrepreneurship Development and Innovation Management (MED&IM)'),(13,'Doctor of Border Security and Management (DBSM)'),(14,'Executive Master of Business Administration (EMBA) in Oil & Gas Management'),(15,'Executive Master of Border Security and Management (EMBSM)'),(16,'Executive Master in City and Local Government Administration (CLGA)')) as v(n,title) on conflict (code) do nothing;
