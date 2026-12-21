import { NextResponse } from 'next/server';
import { addGrant, clearSession, findByRefAndSurname } from '@/lib/session';
import { clientIp, rateLimit } from '@/lib/ratelimit';
import { createAdminClient } from '@/lib/supabase/admin';
import { reconcilePending } from '@/lib/payments';

export async function POST(req: Request) {
  const b = (await req.json().catch(() => null)) as { ref?: string; surname?: string } | null;
  const ref = String(b?.ref ?? '').trim();
  if (!rateLimit(`login:${clientIp(req)}`, 12, 60_000) || !rateLimit(`loginref:${ref.toUpperCase()}`, 6, 600_000))
    return NextResponse.json({ error: 'Too many attempts. Please wait a few minutes.' }, { status: 429 });
  const g = await findByRefAndSurname(ref, String(b?.surname ?? ''));
  if (!g) return NextResponse.json({ error: 'The reference number or surname is not correct.' }, { status: 401 });
  await addGrant(g);
  // Ask Paystack about any payment this reference made but the site has not recorded yet (no webhook needed).
  await reconcilePending(g.id);
  if (g.k === 'a') {
    // The payment record for this reference decides where the applicant goes next.
    const admin = createAdminClient();
    const [{ data: app }, { count }] = await Promise.all([
      admin.from('applications').select('status,payment_status,program:programs(slug)').eq('id', g.id).maybeSingle(),
      admin.from('payments').select('id', { count: 'exact', head: true }).eq('entity_id', g.id).eq('entity_type', 'application').eq('status', 'success'),
    ]);
    const paid = app?.payment_status === 'paid' || !!count;
    if (!paid) return NextResponse.json({ next: `/pay/${g.ref}`, unpaid: true });
    if (app?.status === 'form_pending') return NextResponse.json({ next: `/apply/${(app as any).program?.slug}` });
  }
  return NextResponse.json({ next: g.k === 'a' ? `/dashboard/application/${g.ref}` : `/dashboard/records/${g.ref}` });
}
export async function DELETE() { await clearSession(); return NextResponse.json({ ok: true }); }
