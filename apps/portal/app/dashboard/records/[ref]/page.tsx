import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { RECORD_PIPELINE, RECORD_SERVICES, RECORD_STATUS_LABEL, trackingUrl } from '@unigate/shared';
import { Alert, PageTitle, Pipeline, StatusBadge } from '@unigate/ui';
import { requireGrant } from '@/lib/session';
import { createAdminClient } from '@/lib/supabase/admin';
import { DocUploader } from '@/components/DocUploader';
import { PayButton } from '@/components/PayButton';
import { RecordTiming } from '@/components/RecordTiming';

export const metadata: Metadata = { title: 'Records request' };

export default async function RecordDetail({ params }: { params: Promise<{ ref: string }> }) {
  const { ref } = await params;
  const grant = await requireGrant('r', ref);
  const sb = createAdminClient();
  const { data: r } = await sb.from('transcript_requests').select('*').eq('id', grant.id).maybeSingle();
  if (!r) notFound();
  const svc = RECORD_SERVICES.find((s) => s.code === r.service_code)!;
  const { data: docs } = await sb.from('application_documents').select('*').eq('transcript_id', r.id);
  const byType = new Map((docs ?? []).map((d) => [d.doc_type, d]));
  const unpaid = r.payment_status !== 'paid';
  const missing = svc.uploads.filter((u) => u.required && !byType.has(u.key));
  const timingSet = !!r.details?.urgency && !!r.details?.needed_by;
  const URG: Record<string, string> = { normal: 'Normal', urgent: 'Urgent', very_urgent: 'Very urgent' };
  const url = trackingUrl(r.courier, r.tracking_number);

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <PageTitle title={svc.name} subtitle={`Reference ${r.ref_number}`} actions={<StatusBadge status={r.status} label={RECORD_STATUS_LABEL[r.status]} />} />
      <div className="card"><Pipeline steps={RECORD_PIPELINE} current={r.status} labels={RECORD_STATUS_LABEL} /></div>
      {r.admin_note && <Alert tone="info"><strong>Note from the records office:</strong> {r.admin_note}</Alert>}
      {r.tracking_number && <Alert tone="success">Dispatched via <strong>{r.courier ?? 'courier'}</strong>. Tracking number <span className="ref">{r.tracking_number}</span>{url && <> · <a className="font-semibold underline" href={url} target="_blank" rel="noopener noreferrer">Track parcel</a></>}</Alert>}
      {r.generated_pdf_path && r.payment_status === 'paid' && <a href={`/api/records/pdf?ref=${r.ref_number}`} className="btn-accent">Download official PDF</a>}

      {unpaid
        ? <RecordTiming refNo={r.ref_number} urgency={r.details?.urgency} neededBy={r.details?.needed_by} />
        : timingSet && <p className="card text-sm">Urgency: <strong>{URG[r.details.urgency] ?? r.details.urgency}</strong> · Needed by: <strong>{new Date(r.details.needed_by).toLocaleDateString('en-NG', { day: 'numeric', month: 'long', year: 'numeric' })}</strong></p>}

      <section className="card space-y-4">
        <h2 className="font-heading text-lg font-semibold">Documents</h2>
        {svc.uploads.map((u) => {
          const d = byType.get(u.key);
          return unpaid || r.status === 'verifying'
            ? <DocUploader key={u.key} kind="record" refNo={r.ref_number} docType={u.key} label={u.label} required={u.required} existing={d ? { name: d.original_filename ?? 'Uploaded', size: d.size_bytes, mime: d.mime_type, path: d.storage_path } : null} />
            : d ? <p key={u.key} className="text-sm">{u.label}: <a className="text-primary underline" href={`/api/uploads/view?id=${d.id}`} target="_blank" rel="noopener noreferrer">View</a></p> : null;
        })}
        {r.details?.name_changed && (unpaid || r.status === 'verifying') && (
          <DocUploader kind="record" refNo={r.ref_number} docType="name_change_affidavit" label="Change-of-name affidavit" required
            existing={byType.get('name_change_affidavit') ? { name: byType.get('name_change_affidavit')!.original_filename ?? 'Uploaded', size: byType.get('name_change_affidavit')!.size_bytes, mime: byType.get('name_change_affidavit')!.mime_type, path: '' } : null} />
        )}
      </section>

      {unpaid && (
        <div className="card space-y-3">
          <h2 className="font-heading text-lg font-semibold">Payment</h2>
          {!timingSet ? <Alert tone="warning">Please choose how urgent your request is and the date you need it, then save, before paying.</Alert>
            : missing.length > 0 ? <Alert tone="warning">Upload the required documents above before paying: {missing.map((m) => m.label).join(', ')}.</Alert>
            : <PayButton kind="transcript" refNo={r.ref_number} label="Pay with Paystack" />}
        </div>
      )}
      <Link href="/dashboard" className="text-sm text-primary underline">← Back to dashboard</Link>
    </div>
  );
}
