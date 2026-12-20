import { NextResponse } from 'next/server';
import { clientIp, rateLimit } from '@/lib/ratelimit';
import { lookupPublic } from '@/lib/lookup';

export async function GET(req: Request, { params }: { params: Promise<{ ref: string }> }) {
  if (!rateLimit(`verify:${clientIp(req)}`, 30, 60_000)) return NextResponse.json({ error: 'Too many requests.' }, { status: 429 });
  const { ref } = await params;
  const rec = await lookupPublic(decodeURIComponent(ref));
  if (!rec) return NextResponse.json({ valid: false }, { status: 404 });
  return NextResponse.json({ valid: true, ...rec });
}
