import 'server-only';
import { RECORD_SERVICES, computeCharge, feeCodeForService, nairaToKobo, paymentReference } from '@unigate/shared';
import { initializeTransaction, markPaymentOutcome, settlePayment, verifyTransaction } from '@unigate/payments';
import { createAdminClient } from './supabase/admin';
import { getPublicConfig, portalUrl, programIsOpen } from './config';
import { EDITABLE_APP } from './uploads';
import { notifyPaymentSettled } from './notify';

/**
 * Asks Paystack about every unconfirmed payment for this application / request and records the ones that were paid.
 * Needs no webhook. Safe to call repeatedly: settlePayment only counts a payment once.
 */
export async function reconcilePending(entityId: string): Promise<void> {
  const admin = createAdminClient();
  const { data: pending } = await admin.from('payments').select('reference').eq('entity_id', entityId).eq('status', 'pending').order('created_at', { ascending: false }).limit(6);
  for (const p of pending ?? []) {
    try {
      const tx = await verifyTransaction(p.reference);
      if (tx.status === 'success') await notifyPaymentSettled(await settlePayment(admin, tx));
      else if (tx.status === 'failed' || tx.status === 'reversed') await markPaymentOutcome(admin, p.reference, tx.status as any, tx);
    } catch { /* not paid yet, or Paystack unreachable: leave it pending */ }
  }
}

type Fail = { error: string; status: number; errors?: Record<string, string> };
type Ok = { authorization_url: string; reference: string; access_code?: string; free?: boolean };

export async function startPayment(kind: string, ref: string, grant: { k: 'a' | 'r'; id: string; ref: string }, target?: string): Promise<Ok | Fail> {
  const admin = createAdminClient();
  // Never charge twice: settle any earlier payment that Paystack already received before starting a new one.
  if (grant.ref === ref) await reconcilePending(grant.id);
  const sb = admin; // every lookup below is scoped to the grant's own id
  let email = '';
  const wantsApp = kind === 'application' || kind === 'edit' || kind === 'slip';
  const isReceipt = kind === 'receipt';
  if (grant.ref !== ref || (!isReceipt && grant.k !== (wantsApp ? 'a' : 'r'))) return { error: 'Please enter your reference number and surname first.', status: 401 };

  let feeCode: string, entityType: 'application' | 'transcript' | 'edit_fee' | 'slip' | 'receipt', entityId: string, quantity = 1, tag: 'APP' | 'REC' | 'EDIT' | 'SLIP' | 'RCPT', forPaymentId: string | null = null;

  if (kind === 'application' || kind === 'edit' || kind === 'slip') {
    const { data: app } = await sb.from('applications').select('id,contact_email,status,payment_status,form_data,edit_unlocked,slip_unlocked,program:programs(*,fee:fee_items(code))').eq('id', grant.id).maybeSingle();
    if (!app) return { error: 'Application not found.', status: 404 };
    const program = (app as any).program;
    if (kind === 'slip') {
      if (app.payment_status !== 'paid' || app.status === 'form_pending') return { error: 'Submit your application first.', status: 409 };
      if (app.slip_unlocked) return { error: 'Your slip is already unlocked.', status: 409 };
      feeCode = 'FEE_SLIP'; entityType = 'slip'; tag = 'SLIP';
    } else if (kind === 'edit') {
      if (app.payment_status !== 'paid') return { error: 'Only submitted applications can be edited.', status: 409 };
      if (app.edit_unlocked) return { error: 'Editing is already unlocked.', status: 409 };
      if (['admitted', 'rejected'].includes(app.status)) return { error: 'This application can no longer be edited.', status: 409 };
      feeCode = 'FEE_EDIT'; entityType = 'edit_fee'; tag = 'EDIT';
    } else {
      if (app.payment_status === 'paid') return { error: 'This application is already paid. Go to Continue application and enter your reference number and surname.', status: 409 };
      if (!EDITABLE_APP.includes(app.status)) return { error: 'This application cannot be paid for.', status: 409 };
      const { session } = await getPublicConfig();
      const open = programIsOpen(program, session?.closes_at);
      if (!open.open) return { error: open.reason!, status: 409 };
      feeCode = program.fee?.code; entityType = 'application'; tag = 'APP';
      if (!feeCode) return { error: 'No fee is configured for this programme. Contact support.', status: 409 };
    }
    entityId = app.id; email = (app as any).contact_email ?? '';
  } else if (isReceipt) {
    if (!target) return { error: 'Choose a payment.', status: 400 };
    const { data: tp } = await sb.from('payments').select('id,status,entity_type,payer_email').eq('reference', target).eq('entity_id', grant.id).maybeSingle();
    if (!tp || tp.status !== 'success' || ['slip', 'receipt'].includes(tp.entity_type)) return { error: 'That payment cannot have a receipt.', status: 409 };
    const { data: done } = await sb.from('payments').select('id').eq('for_payment_id', tp.id).eq('status', 'success').limit(1);
    if (done?.length) return { error: 'This receipt is already generated.', status: 409 };
    feeCode = 'FEE_RECEIPT'; entityType = 'receipt'; tag = 'RCPT'; entityId = grant.id; forPaymentId = tp.id; email = tp.payer_email ?? '';
  } else if (kind === 'transcript') {
    const { data: rec } = await sb.from('transcript_requests').select('id,contact_email,status,payment_status,service_code,delivery_method,details').eq('id', grant.id).maybeSingle();
    if (!rec) return { error: 'Request not found.', status: 404 };
    if (rec.payment_status === 'paid') return { error: 'Already paid.', status: 409 };
    if (!rec.details?.urgency || !rec.details?.needed_by) return { error: 'Please choose how urgent your request is and the date you need it.', status: 422 };
    const svc = RECORD_SERVICES.find((s) => s.code === rec.service_code);
    if (!svc) return { error: 'Unknown service.', status: 400 };
    const { data: docs } = await admin.from('application_documents').select('doc_type').eq('transcript_id', rec.id);
    const have = new Set((docs ?? []).map((d) => d.doc_type));
    const missing = svc.uploads.filter((u) => u.required && !have.has(u.key));
    if (missing.length) return { error: `Please upload: ${missing.map((m) => m.label).join(', ')}.`, status: 422 };
    feeCode = feeCodeForService(svc, rec.delivery_method ?? ''); entityType = 'transcript'; entityId = rec.id; tag = 'REC'; email = (rec as any).contact_email ?? '';
    if (svc.perUnit) quantity = Math.min(20, Math.max(1, Number(rec.details?.quantity) || 1));
  } else return { error: 'Invalid request.', status: 400 };

  if (!email) return { error: 'No email address is saved for this request. Contact support.', status: 409 };
  // Server-authoritative price. Nothing about the amount ever comes from the browser.
  const { data: fee } = await admin.from('fee_items').select('id,amount_naira,pass_gateway_fee,is_active').eq('code', feeCode).maybeSingle();
  if (!fee || !fee.is_active) return { error: 'This service is currently unavailable.', status: 409 };
  const charge = computeCharge(nairaToKobo(Number(fee.amount_naira)) * quantity, fee.pass_gateway_fee);

  const reference = paymentReference(tag);
  const { error: insErr } = await admin.from('payments').insert({
    reference, applicant_ref: grant.ref, payer_email: email, entity_type: entityType, entity_id: entityId, fee_item_id: fee.id, for_payment_id: forPaymentId,
    base_amount_kobo: charge.baseKobo, gateway_fee_kobo: charge.feeKobo, amount_kobo: charge.totalKobo,
  });
  if (insErr) return { error: 'Could not start the payment. Please try again.', status: 500 };
  if (entityType === 'application') await admin.from('applications').update({ status: 'awaiting_payment' }).eq('id', entityId).in('status', ['draft', 'awaiting_payment']);

  if (charge.totalKobo === 0) {
    const result = await settlePayment(admin, { status: 'success', reference, amount: 0, currency: 'NGN', channel: 'free' });
    await notifyPaymentSettled(result);
    return { authorization_url: `${portalUrl()}/payment/callback?reference=${reference}`, reference, free: true };
  }
  try {
    const init = await initializeTransaction({
      email, amountKobo: charge.baseKobo, reference, // Paystack adds its own fee on top; charge.totalKobo is what the customer sees and pays
      callbackUrl: `${portalUrl()}/payment/callback?reference=${reference}`,
      metadata: { entity_type: entityType, ref },
    });
    return { authorization_url: init.authorization_url, access_code: init.access_code, reference };
  } catch (e: any) {
    await admin.from('payments').update({ status: 'failed', paystack_metadata: { error: String(e?.message ?? e) } }).eq('reference', reference);
    return { error: 'The payment provider could not be reached. Please try again.', status: 502 };
  }
}
