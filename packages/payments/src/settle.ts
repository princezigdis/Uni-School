import type { PaystackTransaction } from './paystack';

// Minimal structural type so this package does not depend on a Supabase version.
type Admin = { from: (table: string) => any };

export type SettleResult =
  | { status: 'not_found' }
  | { status: 'already_settled'; payment: any }
  | { status: 'amount_mismatch'; payment: any }
  | { status: 'settled'; payment: any; referees: { referee_name: string; referee_email: string; token: string }[] };

/**
 * Idempotently mark a payment successful and advance the linked application / records request.
 * Safe to call from the webhook, the verify route and the admin re-verify button.
 * The amount and currency are compared with what WE stored, never with anything the browser sent.
 */
export async function settlePayment(admin: Admin, tx: PaystackTransaction): Promise<SettleResult> {
  const { data: payment } = await admin.from('payments').select('*').eq('reference', tx.reference).maybeSingle();
  if (!payment) return { status: 'not_found' };
  if (payment.status === 'success') return { status: 'already_settled', payment };

  if (Number(tx.amount) !== Number(payment.amount_kobo) || (tx.currency ?? 'NGN') !== payment.currency) {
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
  let note = { title: 'Payment received', body: 'Thank you. Your payment was confirmed.', link: '/dashboard' };

  if (payment.entity_type === 'application') {
    await admin.from('applications').update({ payment_status: 'paid', status: 'submitted', submitted_at: now }).eq('id', payment.entity_id);
    const { data: app } = await admin.from('applications').select('id, ref_number, form_data').eq('id', payment.entity_id).single();
    note = { title: 'Application submitted', body: `Payment confirmed. Your application ${app?.ref_number ?? ''} is now submitted.`, link: `/dashboard/application/${app?.ref_number ?? ''}` };
    const refs: any[] = Array.isArray(app?.form_data?.referees) ? app.form_data.referees : [];
    if (refs.length) {
      const { count } = await admin.from('referee_requests').select('id', { count: 'exact', head: true }).eq('application_id', payment.entity_id);
      if (!count) {
        const { data: inserted } = await admin.from('referee_requests').insert(
          refs.filter((r) => r?.email && r?.name).map((r) => ({ application_id: payment.entity_id, referee_name: r.name, referee_email: r.email, institution: r.institution ?? null })),
        ).select('referee_name, referee_email, token');
        referees = inserted ?? [];
      }
    }
  } else if (payment.entity_type === 'transcript') {
    await admin.from('transcript_requests').update({ payment_status: 'paid', status: 'verifying' }).eq('id', payment.entity_id);
    const { data: rec } = await admin.from('transcript_requests').select('ref_number').eq('id', payment.entity_id).single();
    note = { title: 'Records request paid', body: `Payment confirmed for ${rec?.ref_number ?? 'your request'}. We are now verifying your records.`, link: `/dashboard/records/${rec?.ref_number ?? ''}` };
  } else if (payment.entity_type === 'edit_fee') {
    await admin.from('applications').update({ edit_unlocked: true }).eq('id', payment.entity_id);
    note = { title: 'Editing unlocked', body: 'You can now correct your application once.', link: '/dashboard' };
  }

  await admin.from('notifications').insert({ user_id: payment.user_id, ...note });
  return { status: 'settled', payment, referees };
}

/** Record a non-success outcome without touching already-successful payments. */
export async function markPaymentOutcome(admin: Admin, reference: string, status: 'failed' | 'abandoned' | 'reversed', meta: unknown) {
  await admin.from('payments').update({ status, paystack_metadata: meta }).eq('reference', reference).neq('status', 'success');
}
