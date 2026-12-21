import { NextResponse } from 'next/server';
import { startPayment } from '@/lib/payments';
import { hasGrant } from '@/lib/session';
import { clientIp, rateLimit } from '@/lib/ratelimit';

export async function POST(req: Request) {
  const b = (await req.json().catch(() => null)) as { kind?: string; ref?: string; target?: string } | null;
  if (!b?.kind || !b.ref) return NextResponse.json({ error: 'Invalid request.' }, { status: 400 });
  const grant = b.kind === 'receipt' ? ((await hasGrant('a', b.ref)) ?? (await hasGrant('r', b.ref))) : await hasGrant(b.kind === 'transcript' ? 'r' : 'a', b.ref);
  if (!grant) return NextResponse.json({ error: 'Please enter your reference number and surname first.' }, { status: 401 });
  if (!rateLimit(`pay:${clientIp(req)}:${b.ref}`, 10, 60_000)) return NextResponse.json({ error: 'Too many attempts. Please wait a minute.' }, { status: 429 });
  const r = await startPayment(b.kind, b.ref, grant, typeof b.target === 'string' ? b.target : undefined);
  if ('error' in r) return NextResponse.json({ error: r.error, errors: r.errors }, { status: r.status });
  return NextResponse.json(r);
}
