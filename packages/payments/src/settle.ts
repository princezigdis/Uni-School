import type { PaystackTransaction } from './paystack';

// Minimal structural type so this package does not depend on a Supabase version.
type Admin = { from: (table: string) => any };

export type SettleResult =
  | { status: 'not_found' }
  | { status: 'already_settled'; payment: any }
  | { status: 'amount_mismatch'; payment: any }
  | { status: 'settled'; payment: any; entityRef?: string; entityType?: string; referees: { referee_name: string; referee_email: string; token: string }[] };

/**
 * Idempotently mark a payment successful and advance the linked application / records request.
 * Safe to call from the webhook, the verify route and the admin re-verify button.
 * The amount and currency are compared with what WE stored, never with anything the browser sent.
 */
export async function settlePayment(admin: Admin, tx: PaystackTransaction): Promise<SettleResult> {
  const { data: payment } = await admin.from('payments').select('*').eq('reference', tx.reference).maybeSingle();
  if (!payment) return { status: 'not_found' };
  if (payment.status === 'success') return { status: 'already_settled', payment };

  // If the Paystack account passes its fee to the customer, the customer pays amount + fee.
  // The price we asked for is then requested_amount, or amount minus fees.
  const paid = Number(tx.amount);
  const fees = Number((tx as any).fees ?? 0);
  const requested = (tx as any).requested_amount != null ? Number((tx as any).requested_amount) : undefined;
  const base = Number(payment.base_amount_kobo ?? payment.amount_kobo);
  const amountOk = paid === Number(payment.amount_kobo) || paid === base
    || (requested !== undefined && requested === base)
    || (fees > 0 && paid - fees === base)
    || (requested !== undefined && requested === Number(payment.amount_kobo))
    || (fees > 0 && paid - fees === Number(payment.amount_kobo));
  if (!amountOk || (tx.currency ?? 'NGN') !== payment.currency) {
    await admin.from('payments').update({ status: 'failed', paystack_metadata: { ...tx, flagged: 'amount_or_currency_mismatch' } }).eq('id', payment.id);
    return { status: 'amount_mismatch', payment };
  }

  // Compare-and-set so two concurrent callers cannot both settle.
  const { data: updated } = await admin.from('payments')
    .update({ status: 'success', channel: tx.channel ?? null, paid_at: tx.paid_at ?? new Date().toISOString(), paystack_metadata: tx })
    .eq('id', payment.id).neq('status', 'success').select('id');
  if (!updated || updated.length === 0) return { status: 'already_settled', payment };

  const now = new Date().toISOString();
  let referees: { referee_name: string; referee_email: string; token: string }[] = [];
  let entityRef: string | undefined;
  let note = { title: 'Payment received', body: 'Thank you. Your payment was confirmed.', link: '/dashboard' };

  if (payment.entity_type === 'application') {
    // Pay first: the application now waits for the applicant to complete and submit the form.
    await admin.from('applications').update({ payment_status: 'paid', status: 'form_pending' }).eq('id', payment.entity_id).in('status', ['draft', 'awaiting_payment']);
    const { data: app } = await admin.from('applications').select('id, ref_number').eq('id', payment.entity_id).single();
    entityRef = app?.ref_number;
    note = { title: 'Payment received: complete your application', body: `Payment confirmed for ${app?.ref_number ?? 'your application'}. Please complete the application form and submit it.`, link: `/dashboard` };
  } else if (payment.entity_type === 'transcript') {
    await admin.from('transcript_requests').update({ payment_status: 'paid', status: 'verifying' }).eq('id', payment.entity_id);
    const { data: rec } = await admin.from('transcript_requests').select('ref_number').eq('id', payment.entity_id).single();
    entityRef = rec?.ref_number;
    note = { title: 'Records request paid', body: `Payment confirmed for ${rec?.ref_number ?? 'your request'}. We are now verifying your records.`, link: `/dashboard/records/${rec?.ref_number ?? ''}` };
  } else if (payment.entity_type === 'edit_fee') {
    await admin.from('applications').update({ edit_unlocked: true }).eq('id', payment.entity_id);
    note = { title: 'Editing unlocked', body: 'You can now correct your application once.', link: '/dashboard' };
  } else if (payment.entity_type === 'slip') {
    await admin.from('applications').update({ slip_unlocked: true }).eq('id', payment.entity_id);
    note = { title: 'Application slip unlocked', body: 'You can now view and print your application slip.', link: '/dashboard' };
  } else if (payment.entity_type === 'receipt') {
    note = { title: 'Receipt ready', body: 'Your payment receipt has been generated.', link: '/dashboard' };
  }

  if (payment.user_id) await admin.from('notifications').insert({ user_id: payment.user_id, ...note });
  return { status: 'settled', payment, referees, entityRef, entityType: payment.entity_type };
}

/** Record a non-success outcome without touching already-successful payments. */
export async function markPaymentOutcome(admin: Admin, reference: string, status: 'failed' | 'abandoned' | 'reversed', meta: unknown) {
  await admin.from('payments').update({ status, paystack_metadata: meta }).eq('reference', reference).neq('status', 'success');
}
