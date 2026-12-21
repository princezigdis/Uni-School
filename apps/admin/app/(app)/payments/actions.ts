'use server';
import { revalidatePath } from 'next/cache';
import { markPaymentOutcome, settlePayment, verifyTransaction } from '@unigate/payments';
import { requireArea } from '@/lib/session';
import { createAdminClient } from '@/lib/supabase/admin';
import { audit } from '@/lib/audit';
import { done, fail } from '@/lib/flash';
import { notifyUser } from '@/lib/mail';

/** Ask Paystack directly what happened to a payment and update our ledger to match. */
export async function reverify(fd: FormData) {
  const staff = await requireArea('payments', 'write');
  const reference = String(fd.get('reference') ?? '');
  const admin = createAdminClient();
  const { data: before } = await admin.from('payments').select('status,payer_email,amount_kobo').eq('reference', reference).maybeSingle();
  if (!before) fail('/payments', 'Payment not found.');
  let outcome = '';
  try {
    const tx = await verifyTransaction(reference);
    if (tx.status === 'success') {
      const r = await settlePayment(admin, tx);
      outcome = r.status;
      if (r.status === 'settled') await notifyUser(before.payer_email, 'Payment confirmed', `We confirmed your payment ${reference}. Thank you.`, '/dashboard');
    } else if (['failed', 'abandoned', 'reversed'].includes(tx.status)) { await markPaymentOutcome(admin, reference, tx.status as any, tx); outcome = tx.status; }
    else outcome = `still ${tx.status} at Paystack`;
  } catch (e: any) { fail('/payments', `Paystack check failed: ${e?.message ?? 'unknown error'}`); }
  await audit(staff, 'payment.reverify', 'payments', reference, { status: before.status }, { outcome });
  revalidatePath('/payments');
  done('/payments', `${reference}: ${outcome}`);
}
