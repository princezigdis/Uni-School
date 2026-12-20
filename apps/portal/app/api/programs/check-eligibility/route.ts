import { NextResponse } from 'next/server';
import { checkEligibility, type EligibilityInput } from '@unigate/shared';
import { getCatalog } from '@/lib/config';
import { clientIp, rateLimit } from '@/lib/ratelimit';

export async function POST(req: Request) {
  if (!rateLimit(`elig:${clientIp(req)}`, 40, 60_000)) return NextResponse.json({ error: 'Too many requests.' }, { status: 429 });
  const body = (await req.json().catch(() => null)) as { slug?: string; input?: EligibilityInput } | null;
  if (!body?.slug || typeof body.input !== 'object') return NextResponse.json({ error: 'slug and input are required.' }, { status: 400 });
  const { programs } = await getCatalog();
  const p = programs.find((x) => x.slug === body.slug && x.is_active);
  if (!p) return NextResponse.json({ error: 'Programme not found.' }, { status: 404 });
  return NextResponse.json(checkEligibility(p.category, p.requirements_json, body.input));
}
