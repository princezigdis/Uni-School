import { NextResponse } from 'next/server';
import { emailLayout, validateAll, type FormSchema } from '@unigate/shared';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { brand } from '@/lib/notify';
import { portalUrl } from '@/lib/config';
import { sendEmail } from '@unigate/shared';

/** Final step of "pay first": validate the completed form and documents, then hand the application to the school. */
export async function POST(_req: Request, { params }: { params: Promise<{ ref: string }> }) {
  const { ref } = await params;
  const sb = await createClient();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Please log in.' }, { status: 401 });
  const { data: app } = await sb.from('applications').select('id,ref_number,status,payment_status,form_data,program:programs(category)').eq('ref_number', ref).maybeSingle();
  if (!app) return NextResponse.json({ error: 'Application not found.' }, { status: 404 });
  if (app.payment_status !== 'paid') return NextResponse.json({ error: 'Please pay the application fee first.' }, { status: 402 });
  if (app.status !== 'form_pending') return NextResponse.json({ error: 'This application has already been submitted.' }, { status: 409 });

  const admin = createAdminClient();
  const { data: schema } = await sb.from('form_schemas').select('steps_json').eq('program_category', (app as any).program?.category).maybeSingle();
  const steps = (schema?.steps_json as FormSchema | undefined)?.steps ?? [];
  const errors = validateAll(steps, app.form_data);
  // File fields are proven by real document rows, not by what the browser put in form_data.
  const { data: docs } = await admin.from('application_documents').select('doc_type').eq('application_id', app.id);
  const have = new Set((docs ?? []).map((d) => d.doc_type));
  for (const f of steps.flatMap((s) => s.fields)) {
    if (f.type === 'file') { if (have.has(f.field_key)) delete errors[f.field_key]; else if (f.required) errors[f.field_key] = `${f.label} is required.`; }
  }
  if (Object.keys(errors).length) return NextResponse.json({ error: 'Please complete all required fields first.', errors }, { status: 422 });

  const { data: moved } = await admin.from('applications').update({ status: 'submitted', submitted_at: new Date().toISOString() })
    .eq('id', app.id).eq('status', 'form_pending').select('id');
  if (!moved?.length) return NextResponse.json({ error: 'This application has already been submitted.' }, { status: 409 });

  let referees: { referee_name: string; referee_email: string; token: string }[] = [];
  const refs: any[] = Array.isArray(app.form_data?.referees) ? app.form_data.referees : [];
  if (refs.length) {
    const { count } = await admin.from('referee_requests').select('id', { count: 'exact', head: true }).eq('application_id', app.id);
    if (!count) {
      const { data: inserted } = await admin.from('referee_requests').insert(
        refs.filter((r) => r?.email && r?.name).map((r) => ({ application_id: app.id, referee_name: r.name, referee_email: r.email, institution: r.institution ?? null })),
      ).select('referee_name, referee_email, token');
      referees = inserted ?? [];
    }
  }
  await admin.from('notifications').insert({ user_id: user.id, title: 'Application submitted', body: `Your application ${app.ref_number} is submitted. Print your slip from your dashboard.`, link: `/dashboard/application/${app.ref_number}` });
  try {
    const b = await brand();
    if (user.email) await sendEmail({ to: user.email, subject: 'Application submitted', html: emailLayout(b, 'Application submitted', `<p>Your application <strong>${app.ref_number}</strong> has been submitted.</p>`, { label: 'View application', url: `${portalUrl()}/dashboard/application/${app.ref_number}` }) });
    for (const r of referees) {
      await sendEmail({ to: r.referee_email, subject: 'Academic reference request', html: emailLayout(b, 'Academic reference request', `<p>Dear ${r.referee_name},</p><p>An applicant has named you as an academic referee. Please complete the short reference form using the secure link below.</p>`, { label: 'Submit reference', url: `${portalUrl()}/referee/${r.token}` }) });
    }
  } catch (e) { console.error('[submit] email failed', e); }
  return NextResponse.json({ ok: true });
}
