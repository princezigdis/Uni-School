import { NextResponse } from 'next/server';
import { markPaymentOutcome, settlePayment, verifyPaystackSignature } from '@unigate/payments';
import { createAdminClient } from '@/lib/supabase/admin';
import { notifyPaymentSettled } from '@/lib/notify';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  const raw = await req.text(); // raw body is required for the HMAC check
  if (!verifyPaystackSignature(raw, req.headers.get('x-paystack-signature'))) {
    return NextResponse.json({ error: 'Invalid signature' }, { status: 401 });
  }
  let event: any;
  try { event = JSON.parse(raw); } catch { return NextResponse.json({ error: 'Bad JSON' }, { status: 400 }); }
  const type: string = event?.event ?? 'unknown';
  const data = event?.data ?? {};
  const reference: string | undefined = data.reference ?? data.transaction_reference;
  if (!reference) return NextResponse.json({ received: true });

  const admin = createAdminClient();
  // Idempotency: Paystack retries. A duplicate (provider, event, reference) is acknowledged and ignored.
  const { error: dup } = await admin.from('webhook_events').insert({ provider: 'paystack', event_type: type, reference, payload: event });
  if (dup?.code === '23505') return NextResponse.json({ duplicate: true });

  try {
    if (type === 'charge.success') {
      const result = await settlePayment(admin, data);
      await notifyPaymentSettled(result);
    } else if (type === 'refund.processed') {
      await markPaymentOutcome(admin, reference, 'reversed', data);
    }
  } catch (e) {
    console.error('[webhook] processing failed', e);
    // Forget the event so Paystack's retry is processed instead of being treated as a duplicate.
    await admin.from('webhook_events').delete().eq('provider', 'paystack').eq('event_type', type).eq('reference', reference);
    return NextResponse.json({ error: 'Processing failed' }, { status: 500 });
  }
  return NextResponse.json({ received: true });
}
