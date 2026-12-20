import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';

/** After replacing flagged documents the applicant sends the file back to the review queue. */
export async function POST(_req: Request, { params }: { params: Promise<{ ref: string }> }) {
  const { ref } = await params;
  const sb = await createClient();
  const { data: app } = await sb.from('applications').select('id,status').eq('ref_number', ref).maybeSingle();
  if (!app) return NextResponse.json({ error: 'Not found.' }, { status: 404 });
  if (app.status !== 'action_required') return NextResponse.json({ error: 'Nothing to resubmit.' }, { status: 409 });
  const { count } = await sb.from('application_documents').select('id', { count: 'exact', head: true }).eq('application_id', app.id).eq('verification_status', 'flagged');
  if (count) return NextResponse.json({ error: 'Please replace every flagged document first.' }, { status: 409 });
  await createAdminClient().from('applications').update({ status: 'under_review', review_note: null }).eq('id', app.id);
  return NextResponse.json({ ok: true });
}
