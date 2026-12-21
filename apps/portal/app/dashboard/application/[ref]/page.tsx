import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { APPLICATION_STATUS_LABEL, PIPELINE, formatKobo, formatNaira, physicalCopiesFor, type FormSchema } from '@unigate/shared';
import { Alert, PageTitle, Pipeline, StatusBadge } from '@unigate/ui';
import { requireGrant } from '@/lib/session';
import { createAdminClient } from '@/lib/supabase/admin';
import { getCatalog } from '@/lib/config';
import { DocUploader } from '@/components/DocUploader';
import { PayButton } from '@/components/PayButton';
import { ResubmitButton } from '@/components/AppActions';
import { ReceiptCell } from '@/components/ReceiptCell';

export const metadata: Metadata = { title: 'Application details' };

export default async function ApplicationDetail({ params }: { params: Promise<{ ref: string }> }) {
  const { ref } = await params;
  const grant = await requireGrant('a', ref);
  const sb = createAdminClient();
  const { data: app } = await sb.from('applications').select('*, program:programs(title,slug,category)').eq('id', grant.id).maybeSingle();
  if (!app) notFound();
  const [{ data: docs }, { data: pays }, { data: slipFees }, { data: schema }, { fees }] = await Promise.all([
    sb.from('application_documents').select('*').eq('application_id', app.id).order('uploaded_at'),
    sb.from('payments').select('id,reference,amount_kobo,status,paid_at,entity_type,for_payment_id').eq('entity_id', app.id).order('created_at', { ascending: false }),
    sb.from('fee_items').select('code,amount_naira').in('code', ['FEE_SLIP', 'FEE_RECEIPT']),
    sb.from('form_schemas').select('steps_json').eq('program_category', (app as any).program.category).maybeSingle(),
    getCatalog(),
  ]);
  const slipPrice = Number(slipFees?.find((f) => f.code === 'FEE_SLIP')?.amount_naira ?? 5000);
  const receiptPrice = Number(slipFees?.find((f) => f.code === 'FEE_RECEIPT')?.amount_naira ?? 2000);
  const receiptDone = new Set((pays ?? []).filter((x) => x.entity_type === 'receipt' && x.status === 'success').map((x) => x.for_payment_id));
  const editFee = fees.find((f) => f.code === 'FEE_EDIT');
  const fileFields = ((schema?.steps_json as FormSchema | undefined)?.steps ?? []).flatMap((s) => s.fields).filter((f) => f.type === 'file');
  const flagged = (docs ?? []).filter((d) => d.verification_status === 'flagged');
  const canEditRequest = app.payment_status === 'paid' && !app.edit_unlocked && !['admitted', 'rejected'].includes(app.status);

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <PageTitle title={(app as any).program.title} subtitle={`Reference ${app.ref_number}`} actions={<StatusBadge status={app.status} label={APPLICATION_STATUS_LABEL[app.status]} />} />
      <div className="card"><Pipeline steps={PIPELINE} current={app.status === 'action_required' ? 'under_review' : app.status} labels={APPLICATION_STATUS_LABEL} /></div>

      {app.status === 'action_required' && (
        <div className="card space-y-4 border-warning">
          <Alert tone="warning"><strong>Action required.</strong> {app.review_note ?? 'Please replace the flagged documents below.'}</Alert>
          {flagged.map((d) => {
            const f = fileFields.find((x) => x.field_key === d.doc_type);
            return <DocUploader key={d.id} kind="application" refNo={app.ref_number} docType={d.doc_type} label={f?.label ?? d.doc_type} required note={d.flag_reason}
              allowedMime={f?.validation?.allowedMime} maxSizeMB={f?.validation?.maxSizeMB} existing={null} />;
          })}
          <ResubmitButton refNo={app.ref_number} />
        </div>
      )}

      {physicalCopiesFor((app as any).program.category) && app.payment_status === 'paid' && app.status !== 'form_pending' && (() => {
        const pc = physicalCopiesFor((app as any).program.category)!;
        return (
          <div className="card space-y-1 text-sm">
            <h2 className="font-heading text-base font-semibold">Physical copies</h2>
            {app.physical_docs_received
              ? <p className="font-semibold text-success">The HRDC Secretariat has received your physical copies ✓</p>
              : (<><p>Please take these to the HRDC Secretariat within {pc.weeks} weeks:</p><ul className="list-disc space-y-0.5 pl-5">{pc.items.map((i) => <li key={i}>{i}</li>)}</ul></>)}
          </div>);
      })()}

      <div className="flex flex-wrap gap-2">
        {(app.payment_status !== 'paid' || app.status === 'form_pending') && <Link href={`/apply/${(app as any).program.slug}`} className="btn-primary">{app.status === 'form_pending' ? 'Complete application form' : 'Pay application fee'}</Link>}
        {app.payment_status === 'paid' && app.status !== 'form_pending' && (app.slip_unlocked
          ? <Link href={`/dashboard/slip/${app.ref_number}`} className="btn-outline">Photocard / application slip</Link>
          : <PayButton kind="slip" refNo={app.ref_number} label={`Photocard / application slip (${formatNaira(slipPrice)})`} variant="btn-outline" />)}
        {app.edit_unlocked && <Link href={`/apply/${(app as any).program.slug}`} className="btn-accent">Edit application</Link>}
        {canEditRequest && editFee && <PayButton kind="edit" refNo={app.ref_number} label={`Request edit (${formatNaira(Number(editFee.amount_naira))})`} variant="btn-outline" />}
      </div>

      <section className="card"><h2 className="mb-2 font-heading text-lg font-semibold">Documents</h2>
        {!docs?.length ? <p className="text-sm text-muted">No documents uploaded.</p> : (
          <ul className="divide-y divide-line text-sm">{docs.map((d) => (
            <li key={d.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
              <span><span className="font-medium">{fileFields.find((f) => f.field_key === d.doc_type)?.label ?? d.doc_type}</span><span className="block text-xs text-muted">{d.original_filename}</span></span>
              <span className="flex items-center gap-3"><StatusBadge status={d.verification_status} /><a className="text-primary underline" href={`/api/uploads/view?id=${d.id}`} target="_blank" rel="noopener noreferrer">View</a></span></li>))}</ul>)}
      </section>

      <section className="card"><h2 className="mb-2 font-heading text-lg font-semibold">Payments</h2>
        {!pays?.length ? <p className="text-sm text-muted">No payments yet.</p> : (
          <ul className="divide-y divide-line text-sm">{pays.map((p) => (<li key={p.reference} className="flex flex-wrap items-center justify-between gap-2 py-2"><span className="ref">{p.reference}</span><span>{formatKobo(p.amount_kobo)}</span><StatusBadge status={p.status} />
            {p.status === 'success' && !['slip', 'receipt'].includes(p.entity_type) && <ReceiptCell reference={p.reference} refNo={app.ref_number} unlocked={receiptDone.has(p.id)} priceNaira={receiptPrice} />}</li>))}</ul>)}
      </section>
    </div>
  );
}
