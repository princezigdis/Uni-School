import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { hasGrant } from '@/lib/session';
import { EDITABLE_APP } from '@/lib/uploads';

/** Autosave of the application form. Only paid, still-editable applications; the login surname never changes. */
export async function PUT(req: Request, { params }: { params: Promise<{ ref: string }> }) {
  const { ref } = await params;
  const g = await hasGrant('a', ref);
  if (!g) return NextResponse.json({ error: 'Please log in again.' }, { status: 401 });
  const b = (await req.json().catch(() => null)) as { form_data?: Record<string, unknown> } | null;
  if (!b?.form_data || typeof b.form_data !== 'object' || JSON.stringify(b.form_data).length > 60_000) return NextResponse.json({ error: 'Invalid data.' }, { status: 400 });
  const admin = createAdminClient();
  const { data: app } = await admin.from('applications').select('status,payment_status,edit_unlocked,form_data').eq('id', g.id).maybeSingle();
  if (!app) return NextResponse.json({ error: 'Not found.' }, { status: 404 });
  if (!EDITABLE_APP.includes(app.status) && !app.edit_unlocked) return NextResponse.json({ error: 'This application can no longer be changed.' }, { status: 409 });
  const { error } = await admin.from('applications').update({ form_data: { ...b.form_data, email: (app.form_data as any)?.email ?? b.form_data.email } }).eq('id', g.id);
  if (error) return NextResponse.json({ error: 'Could not save.' }, { status: 500 });
  return NextResponse.json({ ok: true });
}
