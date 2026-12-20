import { NextResponse } from 'next/server';
import { startPayment } from '@/lib/payments';
import { createClient } from '@/lib/supabase/server';
import { rateLimit } from '@/lib/ratelimit';

export async function POST(req: Request) {
  const sb = await createClient();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Please log in.' }, { status: 401 });
  if (!rateLimit(`pay:${user.id}`, 10, 60_000)) return NextResponse.json({ error: 'Too many attempts. Please wait a minute.' }, { status: 429 });
  const b = (await req.json().catch(() => null)) as { kind?: string; ref?: string } | null;
  if (!b?.kind || !b.ref) return NextResponse.json({ error: 'Invalid request.' }, { status: 400 });
  const r = await startPayment(b.kind, b.ref);
  if ('error' in r) return NextResponse.json({ error: r.error, errors: r.errors }, { status: r.status });
  return NextResponse.json(r);
}
