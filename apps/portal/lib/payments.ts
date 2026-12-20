import 'server-only';
import { RECORD_SERVICES, computeCharge, feeCodeForService, nairaToKobo, paymentReference, validateAll, type FormSchema } from '@unigate/shared';
import { initializeTransaction, settlePayment } from '@unigate/payments';
import { createAdminClient } from './supabase/admin';
import { createClient } from './supabase/server';
import { getPublicConfig, portalUrl, programIsOpen } from './config';
import { EDITABLE_APP } from './uploads';
import { notifyPaymentSettled } from './notify';

type Fail = { error: string; status: number; errors?: Record<string, string> };
type Ok = { authorization_url: string; reference: string; free?: boolean };

export async function startPayment(kind: string, ref: string): Promise<Ok | Fail> {
  const sb = await createClient();
  const { data: { user } } = await sb.auth.getUser();
  if (!user?.email) return { error: 'Please log in.', status: 401 };
  const admin = createAdminClient();

  let feeCode: string, entityType: 'application' | 'transcript' | 'edit_fee', entityId: string, quantity = 1, tag: 'APP' | 'REC' | 'EDIT';

  if (kind === 'application' || kind === 'edit') {
    const { data: app } = await sb.from('applications').select('id,status,payment_status,form_data,edit_unlocked,program:programs(*,fee:fee_items(code))').eq('ref_number', ref).maybeSingle();
    if (!app) return { error: 'Application not found.', status: 404 };
    const program = (app as any).program;
    if (kind === 'edit') {
      if (app.payment_status !== 'paid') return { error: 'Only submitted applications can be edited.', status: 409 };
      if (app.edit_unlocked) return { error: 'Editing is already unlocked.', status: 409 };
      if (['admitted', 'rejected'].includes(app.status)) return { error: 'This application can no longer be edited.', status: 409 };
      feeCode = 'FEE_EDIT'; entityType = 'edit_fee'; tag = 'EDIT';
    } else {
      if (app.payment_status === 'paid') return { error: 'This application is already paid.', status: 409 };
      if (!EDITABLE_APP.includes(app.status)) return { error: 'This application cannot be paid for.', status: 409 };
      const { session } = await getPublicConfig();
      const open = programIsOpen(program, session?.closes_at);
      if (!open.open) return { error: open.reason!, status: 409 };
      const { data: schema } = await sb.from('form_schemas').select('steps_json').eq('program_category', program.category).maybeSingle();
      const steps = (schema?.steps_json as FormSchema | undefined)?.steps ?? [];
      const errors = validateAll(steps, app.form_data);
      // File fields are proven by real document rows, not by what the browser put in form_data.
      const { data: docs } = await admin.from('application_documents').select('doc_type').eq('application_id', app.id);
      const have = new Set((docs ?? []).map((d) => d.doc_type));
      for (const f of steps.flatMap((s) => s.fields)) {
        if (f.type === 'file') { if (have.has(f.field_key)) delete errors[f.field_key]; else if (f.required) errors[f.field_key] = `${f.label} is required.`; }
      }
      if (Object.keys(errors).length) return { error: 'Please complete all required fields before paying.', status: 422, errors };
      feeCode = program.fee?.code; entityType = 'application'; tag = 'APP';
      if (!feeCode) return { error: 'No fee is configured for this programme. Contact support.', status: 409 };
    }
    entityId = app.id;
  } else if (kind === 'transcript') {
    const { data: rec } = await sb.from('transcript_requests').select('id,status,payment_status,service_code,delivery_method,details').eq('ref_number', ref).maybeSingle();
    if (!rec) return { error: 'Request not found.', status: 404 };
    if (rec.payment_status === 'paid') return { error: 'Already paid.', status: 409 };
    const svc = RECORD_SERVICES.find((s) => s.code === rec.service_code);
    if (!svc) return { error: 'Unknown service.', status: 400 };
    const { data: docs } = await admin.from('application_documents').select('doc_type').eq('transcript_id', rec.id);
    const have = new Set((docs ?? []).map((d) => d.doc_type));
    const missing = svc.uploads.filter((u) => u.required && !have.has(u.key));
    if (missing.length) return { error: `Please upload: ${missing.map((m) => m.label).join(', ')}.`, status: 422 };
    feeCode = feeCodeForService(svc, rec.delivery_method ?? ''); entityType = 'transcript'; entityId = rec.id; tag = 'REC';
    if (svc.perUnit) quantity = Math.min(20, Math.max(1, Number(rec.details?.quantity) || 1));
  } else return { error: 'Invalid request.', status: 400 };

  // Server-authoritative price. Nothing about the amount ever comes from the browser.
  const { data: fee } = await admin.from('fee_items').select('id,amount_naira,pass_gateway_fee,is_active').eq('code', feeCode).maybeSingle();
  if (!fee || !fee.is_active) return { error: 'This service is currently unavailable.', status: 409 };
  const charge = computeCharge(nairaToKobo(Number(fee.amount_naira)) * quantity, fee.pass_gateway_fee);

  const reference = paymentReference(tag);
  const { error: insErr } = await admin.from('payments').insert({
    reference, user_id: user.id, entity_type: entityType, entity_id: entityId, fee_item_id: fee.id,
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
      email: user.email, amountKobo: charge.totalKobo, reference,
      callbackUrl: `${portalUrl()}/payment/callback?reference=${reference}`,
      metadata: { entity_type: entityType, ref, user_id: user.id },
    });
    return { authorization_url: init.authorization_url, reference };
  } catch (e: any) {
    await admin.from('payments').update({ status: 'failed', paystack_metadata: { error: String(e?.message ?? e) } }).eq('reference', reference);
    return { error: 'The payment provider could not be reached. Please try again.', status: 502 };
  }
}
