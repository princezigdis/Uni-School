import { NextResponse } from 'next/server';
import { addGrant, clearSession, findByRefAndSurname } from '@/lib/session';
import { clientIp, rateLimit } from '@/lib/ratelimit';

export async function POST(req: Request) {
  const b = (await req.json().catch(() => null)) as { ref?: string; surname?: string } | null;
  const ref = String(b?.ref ?? '').trim();
  if (!rateLimit(`login:${clientIp(req)}`, 12, 60_000) || !rateLimit(`loginref:${ref.toUpperCase()}`, 6, 600_000))
    return NextResponse.json({ error: 'Too many attempts. Please wait a few minutes.' }, { status: 429 });
  const g = await findByRefAndSurname(ref, String(b?.surname ?? ''));
  if (!g) return NextResponse.json({ error: 'The reference number or surname is not correct.' }, { status: 401 });
  await addGrant(g);
  return NextResponse.json({ next: g.k === 'a' ? `/dashboard/application/${g.ref}` : `/dashboard/records/${g.ref}` });
}
export async function DELETE() { await clearSession(); return NextResponse.json({ ok: true }); }
