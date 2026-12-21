import { NextResponse } from 'next/server';
import { clientIp, rateLimit } from '@/lib/ratelimit';
import { lookupPublic } from '@/lib/lookup';

export async function GET(req: Request) {
  if (!rateLimit(`track:${clientIp(req)}`, 12, 60_000)) return NextResponse.json({ error: 'Too many attempts. Please wait a minute.' }, { status: 429 });
  const url = new URL(req.url);
  const ref = url.searchParams.get('ref') ?? '', surname = url.searchParams.get('surname') ?? '';
  if (!/^(\d{10}|REC-\d{4}-\d{4,8})$/i.test(ref.trim()) || surname.trim().length < 2) return NextResponse.json({ error: 'Enter a valid reference and your surname.' }, { status: 400 });
  const rec = await lookupPublic(ref, surname);
  // Same answer for "no such ref" and "wrong surname" so references cannot be probed.
  if (!rec) return NextResponse.json({ error: 'No record matches that reference and surname.' }, { status: 404 });
  return NextResponse.json(rec, { headers: { 'Cache-Control': 'no-store' } });
}
