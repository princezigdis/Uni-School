import { NextResponse } from 'next/server';
import { markPaymentOutcome, settlePayment, verifyTransaction } from '@unigate/payments';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { notifyPaymentSettled } from '@/lib/notify';
import { rateLimit } from '@/lib/ratelimit';

/** Fallback confirmation used by the callback page while it waits for the webhook. */
export async function GET(_req: Request, { params }: { params: Promise<{ ref: string }> }) {
  const { ref } = await params;
  const sb = await createClient();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Please log in.' }, { status: 401 });
  if (!rateLimit(`pverify:${user.id}`, 40, 60_000)) return NextResponse.json({ error: 'Slow down.' }, { status: 429 });

  const admin = createAdminClient();
  const { data: payment } = await admin.from('payments').select('status,user_id,entity_type').eq('reference', ref).maybeSingle();
  if (!payment || payment.user_id !== user.id) return NextResponse.json({ error: 'Payment not found.' }, { status: 404 });
  if (payment.status === 'success') return NextResponse.json({ status: 'success', entity_type: payment.entity_type });

  try {
    const tx = await verifyTransaction(ref);
    if (tx.status === 'success') {
      const result = await settlePayment(admin, tx);
      await notifyPaymentSettled(result);
      return NextResponse.json({ status: result.status === 'amount_mismatch' ? 'failed' : 'success', entity_type: payment.entity_type });
    }
    if (tx.status === 'failed' || tx.status === 'abandoned' || tx.status === 'reversed') {
      await markPaymentOutcome(admin, ref, tx.status as any, tx);
      return NextResponse.json({ status: tx.status });
    }
  } catch { /* Paystack not reachable or reference unknown yet: keep polling */ }
  return NextResponse.json({ status: 'pending' });
}
