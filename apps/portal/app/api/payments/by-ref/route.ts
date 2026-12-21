import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { startPayment } from '@/lib/payments';
import { clientIp, rateLimit } from '@/lib/ratelimit';

/** Pay the application fee with just the reference number (like the school's own portal). Opens nothing: it only starts a payment. */
export async function POST(req: Request) {
  const b = (await req.json().catch(() => null)) as { ref?: string } | null;
  const ref = String(b?.ref ?? '').trim();
  if (!/^\d{10}$/.test(ref)) return NextResponse.json({ error: 'Enter your 10-digit reference number.' }, { status: 400 });
  if (!rateLimit(`payref:${clientIp(req)}`, 12, 60_000)) return NextResponse.json({ error: 'Too many attempts. Please wait a minute.' }, { status: 429 });
  const { data: app } = await createAdminClient().from('applications').select('id,ref_number').eq('ref_number', ref).maybeSingle();
  if (!app) return NextResponse.json({ error: 'Reference number not found.' }, { status: 404 });
  const r = await startPayment('application', app.ref_number, { k: 'a', id: app.id, ref: app.ref_number });
  if ('error' in r) return NextResponse.json({ error: r.error }, { status: r.status });
  return NextResponse.json(r);
}
