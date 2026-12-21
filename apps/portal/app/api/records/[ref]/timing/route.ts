import { NextResponse } from 'next/server';
import { hasGrant } from '@/lib/session';
import { createAdminClient } from '@/lib/supabase/admin';

const URGENCY = ['normal', 'urgent', 'very_urgent'];

export async function PUT(req: Request, { params }: { params: Promise<{ ref: string }> }) {
  const { ref } = await params;
  const grant = await hasGrant('r', ref);
  if (!grant) return NextResponse.json({ error: 'Please enter your reference number and surname first.' }, { status: 401 });
  const b = (await req.json().catch(() => null)) as { urgency?: string; needed_by?: string } | null;
  if (!b?.urgency || !URGENCY.includes(b.urgency)) return NextResponse.json({ error: 'Please choose how urgent your request is.' }, { status: 400 });
  const d = b.needed_by ? new Date(`${b.needed_by}T00:00:00Z`) : null;
  const today = new Date(); today.setUTCHours(0, 0, 0, 0);
  const max = new Date(today); max.setUTCFullYear(max.getUTCFullYear() + 2);
  if (!d || Number.isNaN(d.getTime()) || d < today || d > max) return NextResponse.json({ error: 'Please choose a valid date that is today or later.' }, { status: 400 });

  const sb = createAdminClient();
  const { data: r } = await sb.from('transcript_requests').select('details,payment_status').eq('id', grant.id).maybeSingle();
  if (!r) return NextResponse.json({ error: 'Request not found.' }, { status: 404 });
  if (r.payment_status === 'paid') return NextResponse.json({ error: 'This request has already been paid for.' }, { status: 409 });
  const { error } = await sb.from('transcript_requests').update({ details: { ...(r.details ?? {}), urgency: b.urgency, needed_by: b.needed_by } }).eq('id', grant.id);
  if (error) return NextResponse.json({ error: 'Could not save. Please try again.' }, { status: 500 });
  return NextResponse.json({ ok: true });
}
