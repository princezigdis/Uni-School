'use server';
import { revalidatePath } from 'next/cache';
import { COURIERS, RECORD_STATUSES, RECORD_STATUS_LABEL, trackingUrl } from '@unigate/shared';
import { requireArea } from '@/lib/session';
import { createAdminClient } from '@/lib/supabase/admin';
import { audit } from '@/lib/audit';
import { done, fail } from '@/lib/flash';
import { notifyUser } from '@/lib/mail';

const s = (v: FormDataEntryValue | null, n = 500) => (typeof v === 'string' ? v.trim().slice(0, n) : '');

export async function updateRecord(fd: FormData) {
  const staff = await requireArea('records', 'write');
  const ref = s(fd.get('ref')), path = `/records/${ref}`;
  const status = s(fd.get('status')), courier = s(fd.get('courier'), 40), tracking = s(fd.get('tracking_number'), 80), note = s(fd.get('admin_note'), 1000);
  if (!(RECORD_STATUSES as readonly string[]).includes(status)) fail(path, 'Invalid status.');
  if (courier && !(COURIERS as readonly string[]).includes(courier)) fail(path, 'Unknown courier.');
  const admin = createAdminClient();
  const { data: r } = await admin.from('transcript_requests').select('*').eq('ref_number', ref).maybeSingle();
  if (!r) fail(path, 'Request not found.');
  if (r.payment_status !== 'paid' && status !== 'awaiting_payment' && status !== 'rejected') fail(path, 'This request has not been paid yet.');
  if (status === 'dispatched' && r.delivery_method !== 'email' && r.delivery_method !== 'pickup' && !tracking) fail(path, 'Enter the courier tracking number before marking as dispatched.');

  const patch: Record<string, unknown> = { status, courier: courier || null, tracking_number: tracking || null, admin_note: note || null };
  const file = fd.get('pdf');
  if (file instanceof File && file.size > 0) {
    if (file.type !== 'application/pdf') fail(path, 'Only PDF files can be attached.');
    if (file.size > 5 * 1024 * 1024) fail(path, 'PDF must be 5 MB or smaller.');
    const key = `${process.env.VERCEL_ENV ?? process.env.NODE_ENV}/RECORDS/${new Date().getFullYear()}/${ref}/official_${Date.now()}.pdf`;
    const { error } = await admin.storage.from('unigate-documents-private').upload(key, Buffer.from(await file.arrayBuffer()), { contentType: 'application/pdf' });
    if (error) fail(path, 'Could not upload the PDF.');
    if (r.generated_pdf_path) await admin.storage.from('unigate-documents-private').remove([r.generated_pdf_path]);
    patch.generated_pdf_path = key;
  }
  await admin.from('transcript_requests').update(patch).eq('id', r.id);
  await audit(staff, 'record.update', 'transcript_requests', r.id,
    { status: r.status, courier: r.courier, tracking_number: r.tracking_number, admin_note: r.admin_note },
    { status, courier: courier || null, tracking_number: tracking || null, admin_note: note || null, pdf_attached: !!patch.generated_pdf_path });

  const trackingChanged = tracking && tracking !== r.tracking_number;
  if (status !== r.status || trackingChanged || patch.generated_pdf_path) {
    const link = trackingUrl(courier, tracking);
    const body = trackingChanged
      ? `Your request ${ref} was dispatched via ${courier || 'courier'}. Tracking number: ${tracking}.${link ? ` Track it here: ${link}` : ''}`
      : patch.generated_pdf_path ? `Your document for ${ref} is ready. You can download the PDF from your dashboard.`
      : `Your request ${ref} is now "${RECORD_STATUS_LABEL[status]}".${note ? ` ${note}` : ''}`;
    await notifyUser(r.contact_email, trackingChanged ? 'Your documents were dispatched' : 'Records request update', body, `/dashboard/records/${ref}`, 'View request');
  }
  revalidatePath(path);
  done(path, 'Request updated and the applicant was notified.');
}
