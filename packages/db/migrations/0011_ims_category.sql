-- New application type: Institute of Maritime Studies (IMS)
do $$ declare c text; begin
  select conname into c from pg_constraint where conrelid='public.programs'::regclass and contype='c' and pg_get_constraintdef(oid) like '%category%';
  if c is not null then execute format('alter table public.programs drop constraint %I', c); end if;
end $$;
alter table public.programs add constraint programs_category_check check (category in ('UTME','DE','PG_PGD','PG_MSC','PG_PRO','PG_PHD','ICE','DLI','JUPEB','CERT','HRDC','IMS'));
insert into public.form_schemas(program_category, steps_json) select 'IMS', steps_json from public.form_schemas where program_category='CERT' on conflict (program_category) do nothing;
insert into public.fee_items(code,name,description,category,amount_naira) values ('FEE_IMS','Institute of Maritime Studies (IMS) Form','IMS programmes application','admission',40000) on conflict (code) do nothing;
insert into public.programs(code,slug,title,category,faculty,department,study_modes,session_label,fee_item_id,requirements_json,quota,is_active)
select v.code,v.slug,v.title,'IMS','Institute of Maritime Studies','Freight Forwarding and Supply Chain Management',array['Full-Time'],'2026/2027',(select id from public.fee_items where code='FEE_IMS'),'{}'::jsonb,null,true
from (values
 ('IMS-001','ims-certificate-freight-forwarding-supply-chain','Certificate in Freight Forwarding and Supply Chain Management'),
 ('IMS-002','ims-diploma-freight-forwarding-supply-chain','Diploma in Freight Forwarding and Supply Chain Management'),
 ('IMS-003','ims-higher-diploma-freight-forwarding-supply-chain','Higher Diploma in Freight Forwarding and Supply Chain Management')) as v(code,slug,title) on conflict (code) do nothing;
