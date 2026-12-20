import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { clientIp, rateLimit } from '@/lib/ratelimit';

export async function POST(req: Request, { params }: { params: Promise<{ token: string }> }) {
  if (!rateLimit(`ref:${clientIp(req)}`, 10, 60_000)) return NextResponse.json({ error: 'Too many requests.' }, { status: 429 });
  const { token } = await params;
  const b = (await req.json().catch(() => null)) as Record<string, any> | null;
  const admin = createAdminClient();
  const { data: r } = await admin.from('referee_requests').select('id,submitted_at').eq('token', token).maybeSingle();
  if (!r) return NextResponse.json({ error: 'Invalid link.' }, { status: 404 });
  if (r.submitted_at) return NextResponse.json({ error: 'This reference was already submitted.' }, { status: 409 });
  const str = (v: unknown, n: number) => (typeof v === 'string' ? v.trim().slice(0, n) : '');
  const response = { relationship: str(b?.relationship, 120), years_known: Number(b?.years_known) || 0, rating: str(b?.rating, 30), recommend: !!b?.recommend, comments: str(b?.comments, 3000) };
  if (!response.relationship || !response.rating || response.comments.length < 20) return NextResponse.json({ error: 'Please complete all fields (comments need at least 20 characters).' }, { status: 400 });
  await admin.from('referee_requests').update({ response, submitted_at: new Date().toISOString() }).eq('id', r.id);
  return NextResponse.json({ ok: true });
}
