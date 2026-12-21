import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { COURIERS, RECORD_SERVICES, RECORD_STATUSES, RECORD_STATUS_LABEL, can } from '@unigate/shared';
import { PageTitle, StatusBadge } from '@unigate/ui';
import { requireArea } from '@/lib/session';
import { createAdminClient } from '@/lib/supabase/admin';
import { Flash } from '@/components/Flash';
import { updateRecord } from '../actions';

export const metadata: Metadata = { title: 'Records request' };

export default async function RecordDetail({ params, searchParams }: { params: Promise<{ ref: string }>; searchParams: Promise<{ msg?: string; err?: string }> }) {
  const staff = await requireArea('records');
  const [{ ref }, sp] = await Promise.all([params, searchParams]);
  const admin = createAdminClient();
  const { data: r } = await admin.from('transcript_requests').select('*').eq('ref_number', ref).maybeSingle();
  if (!r) notFound();
  const { data: docs } = await admin.from('application_documents').select('*').eq('transcript_id', r.id);
  const urls = new Map<string, string>();
  for (const d of docs ?? []) { const { data } = await admin.storage.from('unigate-documents-private').createSignedUrl(d.storage_path, 300); if (data) urls.set(d.id, data.signedUrl); }
  const pdfUrl = r.generated_pdf_path ? (await admin.storage.from('unigate-documents-private').createSignedUrl(r.generated_pdf_path, 300)).data?.signedUrl : null;
  const svc = RECORD_SERVICES.find((s) => s.code === r.service_code);
  const write = can(staff.role, 'records', 'write');
  const info: [string, string | null][] = [['Service', svc?.name ?? r.service_code], ['Full name', r.full_name], ['Matric number', r.matric_number], ['Graduation year', String(r.graduation_year ?? '')],
    ['Programme', r.programme], ['Faculty / Dept', [r.faculty, r.department].filter(Boolean).join(' · ')], ['Delivery', r.delivery_method], ['Recipient', r.destination_name], ['Recipient email', r.destination_email],
    ['Address', r.destination_address], ['Recipient phone', r.recipient_phone], ['Urgency', ({ normal: 'Normal', urgent: 'Urgent', very_urgent: 'Very urgent' } as Record<string, string>)[r.details?.urgency] ?? '—'], ['Needed by', r.details?.needed_by ?? '—'], ['Phone', `${r.contact_phone ?? '—'}${r.phone_is_whatsapp ? ' (WhatsApp)' : ''}`], ['Quantity', String(r.details?.quantity ?? 1)], ['Name changed', r.details?.name_changed ? 'Yes (affidavit required)' : 'No']];
  return (
    <>
      <PageTitle title={r.ref_number} subtitle={svc?.name} actions={<div className="flex gap-2"><StatusBadge status={r.status} label={RECORD_STATUS_LABEL[r.status]} /><StatusBadge status={r.payment_status} /></div>} />
      <Flash msg={sp.msg} err={sp.err} />
      <div className="grid gap-5 xl:grid-cols-3">
        <div className="space-y-5 xl:col-span-2">
          <section className="card"><h2 className="mb-2 font-heading text-lg font-semibold">Request details</h2>
            <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">{info.filter(([, v]) => v).map(([k, v]) => (<div key={k}><dt className="text-xs text-muted">{k}</dt><dd className="font-medium capitalize-first break-words">{v}</dd></div>))}</dl></section>
          <section className="card"><h2 className="mb-2 font-heading text-lg font-semibold">Uploaded documents</h2>
            {!docs?.length ? <p className="text-sm text-muted">None.</p> : <ul className="divide-y divide-line text-sm">{docs.map((d) => (<li key={d.id} className="flex items-center justify-between py-2"><span>{svc?.uploads.find((u) => u.key === d.doc_type)?.label ?? d.doc_type.replace(/_/g, ' ')}<span className="block text-xs text-muted">{d.original_filename}</span></span>
              {urls.get(d.id) && <a className="text-primary underline" href={urls.get(d.id)} target="_blank" rel="noopener noreferrer">Open</a>}</li>))}</ul>}</section>
        </div>
        {write && (
          <section className="card h-fit"><h2 className="mb-3 font-heading text-lg font-semibold">Process request</h2>
            <form action={updateRecord} className="space-y-3"><input type="hidden" name="ref" value={r.ref_number} />
              <div><label className="label" htmlFor="st">Status</label><select id="st" name="status" className="input" defaultValue={r.status}>{RECORD_STATUSES.map((s) => <option key={s} value={s}>{RECORD_STATUS_LABEL[s]}</option>)}</select></div>
              <div><label className="label" htmlFor="co">Courier</label><select id="co" name="courier" className="input" defaultValue={r.courier ?? ''}><option value="">None</option>{COURIERS.map((c) => <option key={c}>{c}</option>)}</select></div>
              <div><label className="label" htmlFor="tn">Tracking number</label><input id="tn" name="tracking_number" className="input ref" defaultValue={r.tracking_number ?? ''} /></div>
              <div><label className="label" htmlFor="pdf">Signed PDF (student copy / electronic delivery)</label><input id="pdf" name="pdf" type="file" accept="application/pdf" className="input !p-2" />
                {pdfUrl && <a className="mt-1 inline-block text-xs text-primary underline" href={pdfUrl} target="_blank" rel="noopener noreferrer">Current PDF</a>}</div>
              <div><label className="label" htmlFor="an">Note to applicant</label><textarea id="an" name="admin_note" rows={3} className="input" defaultValue={r.admin_note ?? ''} /></div>
              <button className="btn-primary w-full">Save &amp; notify applicant</button></form>
          </section>)}
      </div>
    </>
  );
}
