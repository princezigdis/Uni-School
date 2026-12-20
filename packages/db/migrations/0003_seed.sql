-- Default branding, fees, sessions, programmes, FAQs and dynamic form schemas.

insert into public.site_settings (site_name, short_name) values ('Uni School Admissions & Records Portal', 'Uni School')
on conflict (singleton) do nothing;

insert into public.fee_items (code, name, category, amount_naira) values
  ('FEE_UTME','Undergraduate UTME Screening Form','admission',2000),
  ('FEE_DE','Direct Entry Application Form','admission',15000),
  ('FEE_PG_PGD','Postgraduate Diploma (PGD) Form','admission',40000),
  ('FEE_PG_MSC','Academic Master''s Application Form','admission',40000),
  ('FEE_PG_PRO','Professional Master''s (MBA/MPH) Form','admission',45000),
  ('FEE_PG_PHD','M.Phil. / Ph.D. Application Form','admission',50000),
  ('FEE_ICE','Institute of Continuing Education (ICE) Form','admission',20000),
  ('FEE_DLI','Distance Learning Institute (DLI) Form','admission',20000),
  ('FEE_JUPEB','Foundation / JUPEB Form','admission',35000),
  ('FEE_CERT_PROG','Certificate / Short Course Form','admission',10000),
  ('FEE_EDIT','Post-Submission Edit Unlock Fee','other',2500),
  ('FEE_TRANS_STUDENT','Student Copy Transcript (PDF)','records',10000),
  ('FEE_TRANS_OFFICIAL_NG','Official Transcript (Local Dispatch)','records',25000),
  ('FEE_TRANS_OFFICIAL_INTL','Official Transcript (International Courier)','records',65000),
  ('FEE_CERT','Degree Certificate Request','records',20000),
  ('FEE_SOR','Statement of Result','records',10000),
  ('FEE_ENG_PROF','English as Medium of Instruction Letter','records',10000),
  ('FEE_VERIFY','Credential / Records Verification','records',20000),
  ('FEE_CTC','Certified True Copy (per document)','records',10000),
  ('FEE_LOSS_CERT','Letter in Lieu of Loss of Certificate','records',30000)
on conflict (code) do nothing;

insert into public.admission_sessions (label, opens_at, closes_at) values
  ('2026/2027 Academic Session', now() - interval '30 days', now() + interval '90 days');

insert into public.banners (title, message, style, cta_label, cta_url) values
  ('Admissions open', '2026/2027 admissions are now open. Check your programme requirements before you pay.', 'info', 'Browse programmes', '/programs');

insert into public.faqs (question, answer, category, sort_order) values
  ('How do I pay for my application?', 'Payment is done online through Paystack using card, bank transfer or USSD. Your payment is confirmed automatically, so you never need to upload a receipt.', 'Payments', 1),
  ('I paid but my application still says awaiting payment.', 'Wait two minutes and refresh your dashboard. Paystack confirms payments in the background. If it still shows awaiting payment, contact support with your payment reference.', 'Payments', 2),
  ('Can I check if I qualify before paying?', 'Yes. Open Programmes, pick a programme and use the eligibility checker. It tells you if you are eligible, need review, or are missing a requirement.', 'Admissions', 3),
  ('What if my phone dies or my data drops while filling the form?', 'Every field is saved on your device as you type and synced to your account when you move between steps. Log in again and continue where you stopped.', 'Admissions', 4),
  ('My passport photograph upload failed.', 'Use a clear JPG or PNG photo. Photos are compressed on your phone automatically. If it still fails, try a smaller photo or take a new picture.', 'Uploads', 5),
  ('I made a mistake after submitting. Can I edit?', 'Yes. Pay the small edit fee from your dashboard to unlock your application once. If staff flagged a document, you can re-upload it for free.', 'Admissions', 6),
  ('How do I track my transcript?', 'Open Track, enter your record reference and surname. When a courier tracking number is added you will see it there and receive an email.', 'Records', 7),
  ('How do I confirm a receipt or photocard is genuine?', 'Scan the QR code on it, or open Verify and type the reference. The result comes straight from our database.', 'Records', 8);

-- Programmes ------------------------------------------------------------
insert into public.programs (code, slug, title, category, faculty, department, study_modes, session_label, fee_item_id, requirements_json, quota)
select p.code, p.slug, p.title, p.category, p.faculty, p.department, p.modes, '2026/2027', f.id,
  case
    when p.category = 'UTME' then jsonb_build_object(
      'min_utme_score', p.score,
      'olevel', jsonb_build_object('min_credits', 5, 'required', to_jsonb(p.req), 'max_sittings', 2),
      'jamb_subjects', to_jsonb(p.jamb))
    when p.category = 'DE' then jsonb_build_object(
      'entry_qualifications', jsonb_build_array('A''Level','JUPEB','OND','HND','NCE','RN/RM'),
      'min_class', 'Lower Credit',
      'olevel', jsonb_build_object('min_credits', 5, 'required', jsonb_build_array('English Language','Mathematics'), 'max_sittings', 2))
    when p.category = 'PG_PGD' then jsonb_build_object('min_degree_class','Third Class','hnd_min_class','Lower Credit','requires_nysc',true,'referees',2)
    when p.category = 'PG_MSC' then jsonb_build_object('min_degree_class','Second Class Lower','requires_nysc',true,'referees',2)
    when p.category = 'PG_PRO' then jsonb_build_object('min_degree_class','Second Class Lower','requires_nysc',true,'referees',2,'work_experience_years',2)
    when p.category = 'PG_PHD' then jsonb_build_object('min_cgpa',3.5,'cgpa_scale',4,'requires_nysc',true,'referees',3,'research_proposal',true)
    when p.category in ('ICE','DLI','JUPEB') then jsonb_build_object(
      'olevel', jsonb_build_object('min_credits', 5, 'required', jsonb_build_array('English Language','Mathematics'), 'max_sittings', 2))
    else jsonb_build_object('open', true)
  end,
  p.quota
from (values
  ('UTME-CSC','utme-computer-science','B.Sc. Computer Science','UTME','Faculty of Science','Computer Science',array['Full-Time'],200,array['English Language','Mathematics','Physics'],array['English Language','Mathematics','Physics','Chemistry'],150),
  ('UTME-ACC','utme-accounting','B.Sc. Accounting','UTME','Faculty of Management Sciences','Accounting',array['Full-Time'],190,array['English Language','Mathematics','Economics'],array['English Language','Mathematics','Economics','Government'],200),
  ('UTME-LAW','utme-law','LL.B. Law','UTME','Faculty of Law','Public & Private Law',array['Full-Time'],220,array['English Language','Literature in English','Government'],array['English Language','Literature in English','Government','Christian Religious Studies'],120),
  ('UTME-MEE','utme-mechanical-engineering','B.Eng. Mechanical Engineering','UTME','Faculty of Engineering','Mechanical Engineering',array['Full-Time'],210,array['English Language','Mathematics','Physics','Chemistry'],array['English Language','Mathematics','Physics','Chemistry'],100),
  ('UTME-NUR','utme-nursing-science','B.NSc. Nursing Science','UTME','Faculty of Basic Medical Sciences','Nursing Science',array['Full-Time'],230,array['English Language','Mathematics','Biology','Chemistry','Physics'],array['English Language','Biology','Chemistry','Physics'],80),
  ('UTME-MAC','utme-mass-communication','B.A. Mass Communication','UTME','Faculty of Social Sciences','Mass Communication',array['Full-Time'],190,array['English Language','Literature in English'],array['English Language','Literature in English','Government','Economics'],180),
  ('UTME-ECO','utme-economics','B.Sc. Economics','UTME','Faculty of Social Sciences','Economics',array['Full-Time'],190,array['English Language','Mathematics','Economics'],array['English Language','Mathematics','Economics','Government'],200),
  ('UTME-EDU','utme-education-english','B.Ed. English Education','UTME','Faculty of Education','Arts Education',array['Full-Time'],180,array['English Language','Mathematics'],array['English Language','Literature in English','Government','Christian Religious Studies'],150),
  ('DE-CSC','de-computer-science','B.Sc. Computer Science (Direct Entry)','DE','Faculty of Science','Computer Science',array['Full-Time'],null,null,null,50),
  ('DE-ACC','de-accounting','B.Sc. Accounting (Direct Entry)','DE','Faculty of Management Sciences','Accounting',array['Full-Time'],null,null,null,60),
  ('DE-LAW','de-law','LL.B. Law (Direct Entry)','DE','Faculty of Law','Public & Private Law',array['Full-Time'],null,null,null,30),
  ('DE-MEE','de-mechanical-engineering','B.Eng. Mechanical Engineering (Direct Entry)','DE','Faculty of Engineering','Mechanical Engineering',array['Full-Time'],null,null,null,40),
  ('PGD-EDU','pgd-education','Postgraduate Diploma in Education','PG_PGD','Faculty of Education','Educational Foundations',array['Full-Time','Part-Time'],null,null,null,100),
  ('PGD-ACC','pgd-accounting','Postgraduate Diploma in Accounting','PG_PGD','Faculty of Management Sciences','Accounting',array['Part-Time'],null,null,null,80),
  ('MSC-CSC','msc-computer-science','M.Sc. Computer Science','PG_MSC','Faculty of Science','Computer Science',array['Full-Time','Part-Time'],null,null,null,40),
  ('MSC-ECO','msc-economics','M.Sc. Economics','PG_MSC','Faculty of Social Sciences','Economics',array['Full-Time','Part-Time'],null,null,null,40),
  ('MSC-EDA','med-educational-administration','M.Ed. Educational Administration','PG_MSC','Faculty of Education','Educational Management',array['Part-Time'],null,null,null,60),
  ('MBA-GEN','mba-business-administration','Master of Business Administration (MBA)','PG_PRO','Faculty of Management Sciences','Business Administration',array['Part-Time','Executive'],null,null,null,80),
  ('MPH-GEN','mph-public-health','Master of Public Health (MPH)','PG_PRO','Faculty of Basic Medical Sciences','Public Health',array['Part-Time'],null,null,null,50),
  ('PHD-CSC','phd-computer-science','Ph.D. Computer Science','PG_PHD','Faculty of Science','Computer Science',array['Full-Time'],null,null,null,15),
  ('PHD-ECO','phd-economics','Ph.D. Economics','PG_PHD','Faculty of Social Sciences','Economics',array['Full-Time'],null,null,null,15),
  ('ICE-ACC','ice-accounting','B.Sc. Accounting (Part-Time)','ICE','Institute of Continuing Education','Accounting',array['Evening','Weekend'],null,null,null,100),
  ('ICE-BUS','ice-business-administration','B.Sc. Business Administration (Part-Time)','ICE','Institute of Continuing Education','Business Administration',array['Evening','Weekend'],null,null,null,100),
  ('DLI-MAC','dli-mass-communication','B.A. Mass Communication (Distance Learning)','DLI','Distance Learning Institute','Mass Communication',array['Distance Learning'],null,null,null,200),
  ('DLI-PAD','dli-public-administration','B.Sc. Public Administration (Distance Learning)','DLI','Distance Learning Institute','Public Administration',array['Distance Learning'],null,null,null,200),
  ('JUP-SCI','jupeb-science','JUPEB Science Programme','JUPEB','Foundation Studies','Science Foundation',array['Full-Time'],null,null,null,120),
  ('JUP-ART','jupeb-arts-social-science','JUPEB Arts & Social Science Programme','JUPEB','Foundation Studies','Arts & Social Science Foundation',array['Full-Time'],null,null,null,120),
  ('CERT-DM','cert-digital-marketing','Certificate in Digital Marketing','CERT','Centre for Short Courses','Business Skills',array['Weekend','Online'],null,null,null,100),
  ('CERT-DA','cert-data-analysis','Certificate in Data Analysis','CERT','Centre for Short Courses','Computing Skills',array['Weekend','Online'],null,null,null,100),
  ('CERT-PM','cert-project-management','Certificate in Project Management','CERT','Centre for Short Courses','Business Skills',array['Weekend','Online'],null,null,null,100)
) as p(code, slug, title, category, faculty, department, modes, score, req, jamb, quota)
join public.fee_items f on f.code = case p.category when 'CERT' then 'FEE_CERT_PROG' else 'FEE_' || p.category end
on conflict (code) do nothing;

-- Dynamic form schemas ------------------------------------------------------
do $$
declare
  states text := $j$["Abia","Adamawa","Akwa Ibom","Anambra","Bauchi","Bayelsa","Benue","Borno","Cross River","Delta","Ebonyi","Edo","Ekiti","Enugu","FCT Abuja","Gombe","Imo","Jigawa","Kaduna","Kano","Katsina","Kebbi","Kogi","Kwara","Lagos","Nasarawa","Niger","Ogun","Ondo","Osun","Oyo","Plateau","Rivers","Sokoto","Taraba","Yobe","Zamfara"]$j$;
  subjects text := $j$["English Language","Mathematics","Further Mathematics","Physics","Chemistry","Biology","Economics","Government","Literature in English","Christian Religious Studies","Islamic Studies","Geography","History","Agricultural Science","Commerce","Financial Accounting","Civic Education","Computer Studies","Data Processing","Technical Drawing","Food and Nutrition","Marketing","Business Studies","Fine Art","Music","French","Yoruba","Igbo","Hausa"]$j$;
  bio jsonb;
  olevel jsonb;
  referees jsonb;
  quals_class text := $j$["First Class","Second Class Upper","Second Class Lower","Third Class","Pass","HND Distinction","HND Upper Credit","HND Lower Credit"]$j$;
  doc_pass text := $j${"field_key":"passport","label":"Passport photograph","type":"file","required":true,"validation":{"allowedMime":["image/jpeg","image/png"],"maxSizeMB":0.5},"help":"Clear face, plain light background."}$j$;
  doc_olevel text := $j${"field_key":"olevel_result","label":"O'Level result","type":"file","required":true,"validation":{"allowedMime":["application/pdf","image/jpeg","image/png"],"maxSizeMB":2}}$j$;
  doc_birth text := $j${"field_key":"birth_cert","label":"Birth certificate or age declaration","type":"file","required":true,"validation":{"allowedMime":["application/pdf","image/jpeg","image/png"],"maxSizeMB":2}}$j$;
  doc_degree text := $j${"field_key":"degree_cert","label":"Degree / HND certificate or statement of result","type":"file","required":true,"validation":{"allowedMime":["application/pdf","image/jpeg","image/png"],"maxSizeMB":2}}$j$;
  doc_nysc text := $j${"field_key":"nysc_cert","label":"NYSC discharge or exemption certificate","type":"file","required":true,"validation":{"allowedMime":["application/pdf","image/jpeg","image/png"],"maxSizeMB":2}}$j$;
  doc_qual text := $j${"field_key":"qualification_cert","label":"A'Level / JUPEB / OND / HND / NCE / RN-RM certificate","type":"file","required":true,"validation":{"allowedMime":["application/pdf","image/jpeg","image/png"],"maxSizeMB":2}}$j$;
  doc_prop text := $j${"field_key":"research_proposal","label":"Research proposal (PDF)","type":"file","required":true,"validation":{"allowedMime":["application/pdf"],"maxSizeMB":3}}$j$;
  doc_id text := $j${"field_key":"id_card","label":"Valid ID (NIN slip, voter's card, passport or driver's licence)","type":"file","required":true,"validation":{"allowedMime":["application/pdf","image/jpeg","image/png"],"maxSizeMB":2}}$j$;
  pg_fields text;
begin
  bio := ($j${"step_number":2,"title":"Bio-Data & Next of Kin","fields":[
    {"field_key":"surname","label":"Surname","type":"text","required":true},
    {"field_key":"first_name","label":"First name","type":"text","required":true},
    {"field_key":"middle_name","label":"Middle name","type":"text"},
    {"field_key":"dob","label":"Date of birth","type":"date","required":true},
    {"field_key":"gender","label":"Gender","type":"select","required":true,"options":["Male","Female"]},
    {"field_key":"marital_status","label":"Marital status","type":"select","required":true,"options":["Single","Married","Divorced","Widowed"]},
    {"field_key":"nationality","label":"Nationality","type":"text","required":true,"placeholder":"Nigerian"},
    {"field_key":"state_of_origin","label":"State of origin","type":"select","required":true,"options":"__STATES__"},
    {"field_key":"lga","label":"Local government area","type":"text","required":true},
    {"field_key":"home_address","label":"Permanent home address","type":"textarea","required":true},
    {"field_key":"nok_name","label":"Next of kin: full name","type":"text","required":true},
    {"field_key":"nok_relationship","label":"Next of kin: relationship","type":"text","required":true},
    {"field_key":"nok_phone","label":"Next of kin: phone","type":"text","required":true,"validation":{"pattern":"^[0-9+ ]{8,15}$"}},
    {"field_key":"nok_address","label":"Next of kin: address","type":"textarea","required":true}
  ]}$j$)::text::jsonb;
  bio := replace(bio::text, '"__STATES__"', states)::jsonb;

  olevel := replace($j${"field_key":"olevel_sittings","label":"O'Level results (maximum 2 sittings)","type":"repeater","required":true,"validation":{"minRows":1,"maxRows":2},"fields":[
    {"field_key":"exam_type","label":"Exam body","type":"select","required":true,"options":["WAEC","NECO","NABTEB"]},
    {"field_key":"exam_year","label":"Exam year","type":"number","required":true,"validation":{"min":1990,"max":2035}},
    {"field_key":"exam_number","label":"Exam number","type":"text","required":true},
    {"field_key":"subjects","label":"Subjects and grades","type":"repeater","required":true,"validation":{"minRows":5,"maxRows":9},"fields":[
      {"field_key":"subject","label":"Subject","type":"select","required":true,"options":"__SUBJECTS__"},
      {"field_key":"grade","label":"Grade","type":"select","required":true,"options":["A1","B2","B3","C4","C5","C6","D7","E8","F9"]}
    ]}
  ]}$j$, '"__SUBJECTS__"', subjects)::jsonb;

  referees := $j${"field_key":"referees","label":"Academic referees","type":"repeater","required":true,"validation":{"minRows":2,"maxRows":3},"help":"We email each referee a secure link automatically after you pay.","fields":[
    {"field_key":"name","label":"Referee name","type":"text","required":true},
    {"field_key":"email","label":"Referee email","type":"text","required":true,"validation":{"pattern":"^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$"}},
    {"field_key":"institution","label":"Institution","type":"text"}
  ]}$j$::jsonb;

  insert into public.form_schemas (program_category, steps_json) values
  ('UTME', jsonb_build_object('steps', jsonb_build_array(bio,
    jsonb_build_object('step_number',3,'title','Academic History','fields', jsonb_build_array(
      $j${"field_key":"jamb_reg_no","label":"JAMB registration number","type":"text","required":true,"validation":{"pattern":"^[0-9]{8,12}[A-Za-z]{2}$"},"placeholder":"e.g. 202612345678AB"}$j$::jsonb,
      $j${"field_key":"jamb_score","label":"UTME score","type":"number","required":true,"validation":{"min":0,"max":400}}$j$::jsonb,
      olevel)),
    jsonb_build_object('step_number',4,'title','Document Uploads','fields', jsonb_build_array(doc_pass::jsonb, doc_olevel::jsonb, doc_birth::jsonb))))),
  ('DE', jsonb_build_object('steps', jsonb_build_array(bio,
    jsonb_build_object('step_number',3,'title','Academic History','fields', jsonb_build_array(
      $j${"field_key":"qualification_type","label":"Entry qualification","type":"select","required":true,"options":["A'Level","JUPEB","OND","HND","NCE","RN/RM"]}$j$::jsonb,
      $j${"field_key":"qualification_institution","label":"Institution attended","type":"text","required":true}$j$::jsonb,
      $j${"field_key":"qualification_year","label":"Year of award","type":"number","required":true,"validation":{"min":1990,"max":2035}}$j$::jsonb,
      jsonb_build_object('field_key','class_of_award','label','Class / grade of award','type','select','required',true,'options',$j$["Distinction","Upper Credit","Lower Credit","Pass","A","B","C","D","E"]$j$::jsonb),
      $j${"field_key":"jamb_reg_no","label":"JAMB registration number (if any)","type":"text","validation":{"pattern":"^[0-9]{8,12}[A-Za-z]{2}$"}}$j$::jsonb,
      olevel)),
    jsonb_build_object('step_number',4,'title','Document Uploads','fields', jsonb_build_array(doc_pass::jsonb, doc_olevel::jsonb, doc_birth::jsonb, doc_qual::jsonb))))),
  ('ICE', jsonb_build_object('steps', jsonb_build_array(bio,
    jsonb_build_object('step_number',3,'title','Academic History','fields', jsonb_build_array(
      $j${"field_key":"study_centre","label":"Preferred study centre","type":"select","required":true,"options":["Main Campus","City Study Centre"]}$j$::jsonb,
      olevel)),
    jsonb_build_object('step_number',4,'title','Document Uploads','fields', jsonb_build_array(doc_pass::jsonb, doc_olevel::jsonb, doc_birth::jsonb))))),
  ('DLI', jsonb_build_object('steps', jsonb_build_array(bio,
    jsonb_build_object('step_number',3,'title','Academic History','fields', jsonb_build_array(olevel)),
    jsonb_build_object('step_number',4,'title','Document Uploads','fields', jsonb_build_array(doc_pass::jsonb, doc_olevel::jsonb, doc_birth::jsonb))))),
  ('JUPEB', jsonb_build_object('steps', jsonb_build_array(bio,
    jsonb_build_object('step_number',3,'title','Academic History','fields', jsonb_build_array(
      $j${"field_key":"subject_combination","label":"Preferred subject combination","type":"text","required":true,"placeholder":"e.g. Physics, Chemistry, Biology"}$j$::jsonb,
      olevel)),
    jsonb_build_object('step_number',4,'title','Document Uploads','fields', jsonb_build_array(doc_pass::jsonb, doc_olevel::jsonb, doc_birth::jsonb))))),
  ('CERT', jsonb_build_object('steps', jsonb_build_array(bio,
    jsonb_build_object('step_number',3,'title','Background','fields', jsonb_build_array(
      $j${"field_key":"highest_qualification","label":"Highest qualification","type":"select","required":true,"options":["No formal qualification","Secondary school certificate","OND / NCE","HND / Bachelor's degree","Postgraduate degree"]}$j$::jsonb,
      $j${"field_key":"motivation","label":"Why do you want to take this course?","type":"textarea","required":true,"validation":{"minLength":30,"maxLength":800}}$j$::jsonb)),
    jsonb_build_object('step_number',4,'title','Document Uploads','fields', jsonb_build_array(doc_pass::jsonb, doc_id::jsonb)))));

  pg_fields := $j$[
    {"field_key":"previous_institution","label":"Institution attended","type":"text","required":true,"placeholder":"e.g. University of Lagos"},
    {"field_key":"degree_type","label":"Degree obtained","type":"select","required":true,"options":["B.Sc.","B.A.","B.Eng.","B.Ed.","LL.B.","B.Tech.","HND","M.Sc.","M.A.","Other"]},
    {"field_key":"discipline","label":"Discipline","type":"text","required":true},
    {"field_key":"degree_class","label":"Class of degree","type":"select","required":true,"options":__CLASS__},
    {"field_key":"cgpa","label":"Final CGPA (on a 5.0 scale unless stated)","type":"number","required":true,"validation":{"min":1,"max":5,"step":0.01}},
    {"field_key":"graduation_year","label":"Graduation year","type":"number","required":true,"validation":{"min":1980,"max":2035}},
    {"field_key":"nysc_number","label":"NYSC discharge / exemption certificate number","type":"text","required":true,"placeholder":"e.g. NYSC/LAS/2024/123456"}
  ]$j$;
  pg_fields := replace(pg_fields, '__CLASS__', quals_class);

  insert into public.form_schemas (program_category, steps_json)
  select cat, jsonb_build_object('steps', jsonb_build_array(bio,
    jsonb_build_object('step_number',3,'title','Academic & National Service History',
      'fields', (pg_fields::jsonb)
        || case when cat = 'PG_PRO' then jsonb_build_array($j${"field_key":"work_experience_years","label":"Years of relevant work experience","type":"number","required":true,"validation":{"min":0,"max":50}}$j$::jsonb) else '[]'::jsonb end
        || case when cat in ('PG_MSC','PG_PHD') then jsonb_build_array($j${"field_key":"research_area","label":"Proposed research area","type":"textarea","required":true,"validation":{"minLength":30,"maxLength":1000}}$j$::jsonb) else '[]'::jsonb end
        || jsonb_build_array(referees)),
    jsonb_build_object('step_number',4,'title','Document Uploads',
      'fields', jsonb_build_array(doc_pass::jsonb, doc_degree::jsonb, doc_nysc::jsonb)
        || case when cat = 'PG_PHD' then jsonb_build_array(doc_prop::jsonb) else '[]'::jsonb end)))
  from (values ('PG_PGD'),('PG_MSC'),('PG_PRO'),('PG_PHD')) as c(cat);
end $$;
