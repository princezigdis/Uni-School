import { NextResponse } from 'next/server';
import { validateAll, type FormSchema } from '@unigate/shared';
import { hasGrant } from '@/lib/session';
import { createAdminClient } from '@/lib/supabase/admin';

/** Final step of "pay first": validate the completed form and documents, then hand the application to the school. */
export async function POST(_req: Request, { params }: { params: Promise<{ ref: string }> }) {
  const { ref } = await params;
  const g = await hasGrant('a', ref);
  if (!g) return NextResponse.json({ error: 'Please log in again.' }, { status: 401 });
  const sb = createAdminClient();
  const { data: app } = await sb.from('applications').select('id,ref_number,contact_email,status,payment_status,form_data,program:programs(category)').eq('id', g.id).maybeSingle();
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
  return NextResponse.json({ ok: true });
}
