import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { APPLICATION_STATUS_LABEL, can, formatKobo, physicalCopiesFor, type FormField, type FormSchema } from '@unigate/shared';
import { PageTitle, StatusBadge } from '@unigate/ui';
import { requireArea } from '@/lib/session';
import { createAdminClient } from '@/lib/supabase/admin';
import { Flash } from '@/components/Flash';
import { approveDocument, flagDocument, reviewApplication, setPhysicalDocs, unlockEdit } from '../actions';

export const metadata: Metadata = { title: 'Application' };

function Value({ f, v }: { f: FormField; v: any }) {
  if (v === undefined || v === null || v === '') return <span className="text-muted">—</span>;
  if (f.type === 'file') return <span>{v?.name ?? 'Uploaded'}</span>;
  if (f.type === 'checkbox') return <span>{v ? 'Yes' : 'No'}</span>;
  if (f.type === 'repeater' && Array.isArray(v)) return (
    <div className="space-y-1">{v.map((row, i) => (
      <div key={i} className="rounded-ctl bg-canvas p-2 text-xs">
        {(f.fields ?? []).map((c) => (<div key={c.field_key}><span className="text-muted">{c.label}: </span><Value f={c} v={row?.[c.field_key]} /></div>))}
      </div>))}</div>);
  return <span className="break-words">{String(v)}</span>;
}

export default async function ApplicationDetail({ params, searchParams }: { params: Promise<{ ref: string }>; searchParams: Promise<{ msg?: string; err?: string }> }) {
  const staff = await requireArea('applications');
  const [{ ref }, sp] = await Promise.all([params, searchParams]);
  const admin = createAdminClient();
  const { data: app } = await admin.from('applications').select('*, program:programs(title,category,faculty,department)').eq('ref_number', ref).maybeSingle();
  if (!app) notFound();
  const [{ data: schema }, { data: docs }, { data: pays }, { data: refs }, { data: logs }] = await Promise.all([
    admin.from('form_schemas').select('steps_json').eq('program_category', (app as any).program.category).maybeSingle(),
    admin.from('application_documents').select('*').eq('application_id', app.id).order('uploaded_at'),
    admin.from('payments').select('reference,amount_kobo,status,paid_at,channel').eq('entity_id', app.id).order('created_at', { ascending: false }),
    admin.from('referee_requests').select('referee_name,referee_email,submitted_at,response').eq('application_id', app.id),
    admin.from('audit_logs').select('action,admin_email,created_at').eq('target_id', app.id).order('created_at', { ascending: false }).limit(15),
  ]);
  const steps = (schema?.steps_json as FormSchema | undefined)?.steps ?? [];
  const labelOf = new Map(steps.flatMap((s) => s.fields).map((f) => [f.field_key, f.label]));
  const write = can(staff.role, 'applications', 'write');
  const urls = new Map<string, string>();
  for (const d of docs ?? []) { const { data } = await admin.storage.from('unigate-documents-private').createSignedUrl(d.storage_path, 300); if (data) urls.set(d.id, data.signedUrl); }
  const name = [app.form_data?.surname, app.form_data?.first_name, app.form_data?.middle_name].filter(Boolean).join(' ');

  return (
    <>
      <PageTitle title={name || app.ref_number} subtitle={`${(app as any).program.title} · ${app.ref_number}`} actions={<div className="flex gap-2"><StatusBadge status={app.status} label={APPLICATION_STATUS_LABEL[app.status]} /><StatusBadge status={app.payment_status} /></div>} />
      <Flash msg={sp.msg} err={sp.err} />
      <div className="grid gap-5 xl:grid-cols-3">
        <div className="space-y-5 xl:col-span-2">
          {steps.map((st) => (
            <section key={st.step_number} className="card"><h2 className="mb-2 font-heading text-lg font-semibold">{st.title}</h2>
              <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">{st.fields.filter((f) => f.type !== 'file').map((f) => (
                <div key={f.field_key} className={f.type === 'repeater' || f.type === 'textarea' ? 'sm:col-span-2' : ''}><dt className="text-xs text-muted">{f.label}</dt><dd className="font-medium"><Value f={f} v={app.form_data?.[f.field_key]} /></dd></div>))}</dl>
            </section>))}
          <section className="card"><h2 className="mb-3 font-heading text-lg font-semibold">Document inspector</h2>
            {!docs?.length ? <p className="text-sm text-muted">No documents.</p> : (
              <div className="grid gap-4 sm:grid-cols-2">{docs.map((d) => (
                <div key={d.id} className="rounded-card border border-line p-3">
                  <div className="mb-2 flex items-center justify-between gap-2"><p className="text-sm font-semibold">{labelOf.get(d.doc_type) ?? d.doc_type}</p><StatusBadge status={d.verification_status} /></div>
                  {urls.get(d.id) && (d.mime_type.startsWith('image/')
                    // eslint-disable-next-line @next/next/no-img-element
                    ? <a href={urls.get(d.id)} target="_blank" rel="noopener noreferrer"><img src={urls.get(d.id)} alt={d.doc_type} className="mb-2 max-h-64 w-full rounded-ctl border border-line object-contain" /></a>
                    : <a className="mb-2 block text-sm text-primary underline" href={urls.get(d.id)} target="_blank" rel="noopener noreferrer">Open PDF</a>)}
                  <p className="text-xs text-muted">{d.original_filename} · {(d.size_bytes / 1024).toFixed(0)} KB</p>
                  {d.flag_reason && <p className="mt-1 text-xs text-danger">Flag: {d.flag_reason}</p>}
                  {write && (
                    <div className="mt-2 space-y-2">
                      <form action={approveDocument}><input type="hidden" name="doc_id" value={d.id} /><input type="hidden" name="ref" value={app.ref_number} /><button className="btn-outline btn-sm">Approve</button></form>
                      <form action={flagDocument} className="flex gap-2"><input type="hidden" name="doc_id" value={d.id} /><input type="hidden" name="ref" value={app.ref_number} />
                        <input name="reason" className="input !min-h-[36px] text-xs" placeholder="Reason, e.g. photo is blurry" required minLength={5} aria-label="Flag reason" /><button className="btn-danger btn-sm">Flag</button></form>
                    </div>)}
                </div>))}</div>)}
          </section>
        </div>
        <div className="space-y-5">
          {write && (
            <section className="card"><h2 className="mb-2 font-heading text-lg font-semibold">Review decision</h2>
              <form action={reviewApplication} className="space-y-3"><input type="hidden" name="ref" value={app.ref_number} />
                <div><label className="label" htmlFor="rs">Set status</label><select id="rs" name="status" className="input" defaultValue={app.status}>{['under_review', 'action_required', 'verified', 'admitted', 'rejected'].map((s) => <option key={s} value={s}>{APPLICATION_STATUS_LABEL[s]}</option>)}</select></div>
                <div><label className="label" htmlFor="rn">Note to applicant</label><textarea id="rn" name="note" rows={3} className="input" defaultValue={app.review_note ?? ''} /></div>
                <button className="btn-primary w-full">Save decision</button></form>
              {app.payment_status === 'paid' && !app.edit_unlocked && <form action={unlockEdit} className="mt-3"><input type="hidden" name="ref" value={app.ref_number} /><button className="btn-outline btn-sm w-full">Unlock one free edit</button></form>}
              {app.edit_unlocked && <p className="mt-2 text-xs text-warning">Editing is currently unlocked for the applicant.</p>}
            </section>)}
          {physicalCopiesFor((app as any).program.category) && (
            <section className="card"><h2 className="mb-2 font-heading text-lg font-semibold">Physical copies</h2>
              <p className="text-sm">{app.physical_docs_received ? <>Received{app.physical_docs_received_at ? ` on ${new Date(app.physical_docs_received_at).toLocaleDateString('en-NG')}` : ''}.</> : 'Not received yet.'}</p>
              {write && <form action={setPhysicalDocs} className="mt-2"><input type="hidden" name="ref" value={app.ref_number} /><input type="hidden" name="received" value={app.physical_docs_received ? '0' : '1'} />
                <button className="btn-outline btn-sm w-full">{app.physical_docs_received ? 'Mark as not received' : 'Mark physical copies received'}</button></form>}
            </section>)}
          <section className="card"><h2 className="mb-2 font-heading text-lg font-semibold">Payments</h2>
            {!pays?.length ? <p className="text-sm text-muted">None.</p> : <ul className="space-y-2 text-sm">{pays.map((p) => (<li key={p.reference} className="flex flex-wrap items-center justify-between gap-1"><span className="ref">{p.reference}</span><span>{formatKobo(p.amount_kobo)}</span><StatusBadge status={p.status} /></li>))}</ul>}
            {can(staff.role, 'payments') && <Link href={`/payments?q=${app.ref_number}`} className="mt-2 inline-block text-xs text-primary underline">Open in ledger</Link>}</section>
          {!!refs?.length && <section className="card"><h2 className="mb-2 font-heading text-lg font-semibold">Referees</h2>
            <ul className="space-y-3 text-sm">{refs.map((r) => (<li key={r.referee_email}><p className="font-medium">{r.referee_name}</p><p className="text-xs text-muted">{r.referee_email}</p>
              {r.submitted_at ? <p className="mt-1 rounded-ctl bg-canvas p-2 text-xs"><strong>{(r.response as any)?.rating}</strong>{(r.response as any)?.recommend ? ' · Recommends' : ' · Does not recommend'}<br />{(r.response as any)?.comments}</p> : <StatusBadge status="pending" label="Awaiting reference" />}</li>))}</ul></section>}
          <section className="card"><h2 className="mb-2 font-heading text-lg font-semibold">Activity</h2>
            {!logs?.length ? <p className="text-sm text-muted">No staff activity yet.</p> : <ul className="space-y-1 text-xs">{logs.map((l, i) => (<li key={i}><span className="font-medium">{l.action}</span> · {l.admin_email} · {new Date(l.created_at).toLocaleString('en-NG')}</li>))}</ul>}</section>
        </div>
      </div>
    </>
  );
}
