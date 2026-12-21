'use server';
import { revalidatePath } from 'next/cache';
import { APPLICATION_STATUS_LABEL } from '@unigate/shared';
import { requireArea } from '@/lib/session';
import { createAdminClient } from '@/lib/supabase/admin';
import { audit } from '@/lib/audit';
import { done, fail } from '@/lib/flash';
import { notifyUser } from '@/lib/mail';

const s = (v: FormDataEntryValue | null, n = 500) => (typeof v === 'string' ? v.trim().slice(0, n) : '');

export async function approveDocument(fd: FormData) {
  const staff = await requireArea('applications', 'write');
  const id = s(fd.get('doc_id')), ref = s(fd.get('ref'));
  const admin = createAdminClient();
  const { data: old } = await admin.from('application_documents').select('verification_status,doc_type').eq('id', id).maybeSingle();
  if (!old) fail(`/applications/${ref}`, 'Document not found.');
  await admin.from('application_documents').update({ verification_status: 'approved', flag_reason: null }).eq('id', id);
  await audit(staff, 'document.approve', 'application_documents', id, old, { verification_status: 'approved' });
  revalidatePath(`/applications/${ref}`);
  done(`/applications/${ref}`, 'Document approved.');
}

export async function flagDocument(fd: FormData) {
  const staff = await requireArea('applications', 'write');
  const id = s(fd.get('doc_id')), ref = s(fd.get('ref')), reason = s(fd.get('reason'), 300);
  if (reason.length < 5) fail(`/applications/${ref}`, 'Give the applicant a clear reason (at least 5 characters).');
  const admin = createAdminClient();
  const { data: doc } = await admin.from('application_documents').select('doc_type,application_id').eq('id', id).maybeSingle();
  if (!doc?.application_id) fail(`/applications/${ref}`, 'Document not found.');
  const { data: app } = await admin.from('applications').select('id,contact_email,ref_number').eq('id', doc.application_id).maybeSingle();
  if (!app) fail(`/applications/${ref}`, 'Application not found.');
  await admin.from('application_documents').update({ verification_status: 'flagged', flag_reason: reason }).eq('id', id);
  await admin.from('applications').update({ status: 'action_required', review_note: `${doc.doc_type.replace(/_/g, ' ')}: ${reason}` }).eq('id', app.id);
  await audit(staff, 'document.flag', 'application_documents', id, null, { reason, doc_type: doc.doc_type });
  await notifyUser(app.contact_email, 'Action required on your application', `A document needs to be replaced: ${reason}`, `/dashboard/application/${app.ref_number}`, 'Fix documents');
  revalidatePath(`/applications/${ref}`);
  done(`/applications/${ref}`, 'Document flagged. The applicant was emailed.');
}

const REVIEW_STATUSES = ['under_review', 'verified', 'admitted', 'rejected', 'action_required'];
export async function reviewApplication(fd: FormData) {
  const staff = await requireArea('applications', 'write');
  const ref = s(fd.get('ref')), status = s(fd.get('status')), note = s(fd.get('note'), 1000);
  if (!REVIEW_STATUSES.includes(status)) fail(`/applications/${ref}`, 'Invalid status.');
  const admin = createAdminClient();
  const { data: app } = await admin.from('applications').select('id,contact_email,status,payment_status,review_note').eq('ref_number', ref).maybeSingle();
  if (!app) fail(`/applications/${ref}`, 'Application not found.');
  if (app.payment_status !== 'paid') fail(`/applications/${ref}`, 'Only paid applications can be reviewed.');
  if (status === 'action_required' && note.length < 5) fail(`/applications/${ref}`, 'Add a note telling the applicant what to fix.');
  await admin.from('applications').update({ status, review_note: note || null }).eq('id', app.id);
  await audit(staff, 'application.review', 'applications', app.id, { status: app.status, review_note: app.review_note }, { status, review_note: note || null });
  if (status !== app.status) await notifyUser(app.contact_email, `Application update: ${APPLICATION_STATUS_LABEL[status]}`, note || `Your application ${ref} is now "${APPLICATION_STATUS_LABEL[status]}".`, `/dashboard/application/${ref}`, 'View application');
  revalidatePath(`/applications/${ref}`);
  done(`/applications/${ref}`, 'Application updated.');
}

export async function unlockEdit(fd: FormData) {
  const staff = await requireArea('applications', 'write');
  const ref = s(fd.get('ref'));
  const admin = createAdminClient();
  const { data: app } = await admin.from('applications').select('id,contact_email,payment_status').eq('ref_number', ref).maybeSingle();
  if (!app || app.payment_status !== 'paid') fail(`/applications/${ref}`, 'Only paid applications can be unlocked.');
  await admin.from('applications').update({ edit_unlocked: true }).eq('id', app.id);
  await audit(staff, 'application.unlock_edit', 'applications', app.id, { edit_unlocked: false }, { edit_unlocked: true });
  await notifyUser(app.contact_email, 'Editing unlocked', 'You can now correct your application once.', `/dashboard/application/${ref}`, 'Edit application');
  done(`/applications/${ref}`, 'Editing unlocked for the applicant.');
}

export async function setPhysicalDocs(fd: FormData) {
  const staff = await requireArea('applications', 'write');
  const ref = s(fd.get('ref')), received = s(fd.get('received')) === '1';
  const admin = createAdminClient();
  const { data: app } = await admin.from('applications').select('id,physical_docs_received').eq('ref_number', ref).maybeSingle();
  if (!app) fail(`/applications/${ref}`, 'Application not found.');
  await admin.from('applications').update({ physical_docs_received: received, physical_docs_received_at: received ? new Date().toISOString() : null }).eq('id', app.id);
  await audit(staff, received ? 'application.physical_received' : 'application.physical_unmarked', 'applications', app.id, { physical_docs_received: app.physical_docs_received }, { physical_docs_received: received });
  revalidatePath(`/applications/${ref}`);
  done(`/applications/${ref}`, received ? 'Marked as: physical copies received.' : 'Physical copies marked as not received.');
}
