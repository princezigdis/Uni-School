import { NextResponse } from 'next/server';
import { markPaymentOutcome, settlePayment, verifyTransaction } from '@unigate/payments';
import { addGrant, hasGrant } from '@/lib/session';
import { createAdminClient } from '@/lib/supabase/admin';
import { notifyPaymentSettled } from '@/lib/notify';
import { rateLimit } from '@/lib/ratelimit';

/** Fallback confirmation used by the callback page while it waits for the webhook. */
export async function GET(_req: Request, { params }: { params: Promise<{ ref: string }> }) {
  const { ref } = await params;
  if (!rateLimit(`pverify:${ref}`, 40, 60_000)) return NextResponse.json({ error: 'Slow down.' }, { status: 429 });

  const admin = createAdminClient();
  const { data: payment } = await admin.from('payments').select('status,entity_type,entity_id').eq('reference', ref).maybeSingle();
  if (!payment) return NextResponse.json({ error: 'Payment not found.' }, { status: 404 });
  // The unguessable Paystack reference proves this browser started the payment: hand over the reference number and sign in.
  const done = async () => {
    if (payment.entity_type === 'transcript') {
      const { data: r } = await admin.from('transcript_requests').select('id,ref_number').eq('id', payment.entity_id).maybeSingle();
      if (r) await addGrant({ k: 'r', id: r.id, ref: r.ref_number });
      return { ref: r?.ref_number ?? null, next: r ? `/dashboard/records/${r.ref_number}` : '/continue' };
    }
    if (payment.entity_type === 'receipt') {
      const { data: rp } = await admin.from('payments').select('reference').eq('id', (await admin.from('payments').select('for_payment_id').eq('reference', ref).maybeSingle()).data?.for_payment_id ?? '').maybeSingle();
      const { data: a2 } = await admin.from('applications').select('ref_number').eq('id', payment.entity_id).maybeSingle();
      if (a2 && (await hasGrant('a', a2.ref_number)) && rp) return { ref: null, next: `/dashboard/receipt/${rp.reference}` };
      return { ref: null, next: '/dashboard' };
    }
    const { data: a } = await admin.from('applications').select('id,ref_number,program:programs(slug)').eq('id', payment.entity_id).maybeSingle();
    if (!a) return { ref: null, next: '/continue' };
    // Paying with a reference number alone never opens the form: that still needs the surname.
    const mine = !!(await hasGrant('a', a.ref_number));
    if (!mine) return { ref: a.ref_number, next: '/continue' };
    return { ref: payment.entity_type === 'application' ? a.ref_number : null, next: payment.entity_type === 'application' ? `/apply/${(a as any).program?.slug}` : payment.entity_type === 'slip' ? `/dashboard/slip/${a.ref_number}` : `/dashboard/application/${a.ref_number}` };
  };
  if (payment.status === 'success') return NextResponse.json({ status: 'success', entity_type: payment.entity_type, ...(await done()) });

  try {
    const tx = await verifyTransaction(ref);
    if (tx.status === 'success') {
      const result = await settlePayment(admin, tx);
      await notifyPaymentSettled(result);
      return NextResponse.json({ status: result.status === 'amount_mismatch' ? 'failed' : 'success', entity_type: payment.entity_type, ...(await done()) });
    }
    if (tx.status === 'failed' || tx.status === 'abandoned' || tx.status === 'reversed') {
      await markPaymentOutcome(admin, ref, tx.status as any, tx);
      return NextResponse.json({ status: tx.status });
    }
  } catch { /* Paystack not reachable or reference unknown yet: keep polling */ }
  return NextResponse.json({ status: 'pending' });
}
