import type { Metadata } from 'next';
import QRCode from 'qrcode';
import { notFound, redirect } from 'next/navigation';
import { APPLICATION_STATUS_LABEL, physicalCopiesFor } from '@unigate/shared';
import { requireGrant } from '@/lib/session';
import { createAdminClient } from '@/lib/supabase/admin';
import { getPublicConfig, portalUrl } from '@/lib/config';
import { signedViewUrl } from '@/lib/uploads';
import { PrintButton } from '@/components/AppActions';

export const metadata: Metadata = { title: 'Application slip', robots: { index: false } };

export default async function Slip({ params }: { params: Promise<{ ref: string }> }) {
  const { ref } = await params;
  const grant = await requireGrant('a', ref);
  const sb = createAdminClient();
  const { data: app } = await sb.from('applications').select('*, program:programs(title,category,faculty,department)').eq('id', grant.id).maybeSingle();
  if (!app || app.payment_status !== 'paid' || app.status === 'form_pending') notFound();
  if (!app.slip_unlocked) redirect(`/dashboard/application/${app.ref_number}`);
  const { data: docs } = await sb.from('application_documents').select('storage_path,doc_type').eq('application_id', app.id).eq('doc_type', 'passport').limit(1);
  const [{ settings }, qr, photo, { data: pay }] = await Promise.all([
    getPublicConfig(), QRCode.toDataURL(`${portalUrl()}/verify/${ref}`, { margin: 1, width: 160 }),
    docs?.[0] ? signedViewUrl(docs[0].storage_path, 600) : Promise.resolve(null),
    sb.from('payments').select('reference,paid_at').eq('entity_id', app.id).eq('status', 'success').order('paid_at', { ascending: false }).limit(1).maybeSingle(),
  ]);
  const physical = physicalCopiesFor((app as any).program.category);
  const d = app.form_data ?? {};
  const rows: [string, string][] = [
    ['Name', `${d.surname ?? ''} ${d.first_name ?? ''} ${d.middle_name ?? ''}`.trim()], ['Programme', (app as any).program.title], ['Faculty / Department', `${(app as any).program.faculty} · ${(app as any).program.department}`],
    ['Date of birth', d.dob ?? '—'], ['Gender', d.gender ?? '—'], ['State of origin', d.state_of_origin ?? '—'], ['Phone', d.phone ?? '—'], ['Status', APPLICATION_STATUS_LABEL[app.status]],
  ];
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <PrintButton />
      <article className="relative overflow-hidden rounded-card border-2 border-primary bg-white p-6 print:border print:shadow-none">
        <header className="flex items-center justify-between border-b border-line pb-3"><div><p className="font-heading text-lg font-bold text-primary">{settings.site_name}</p><p className="text-xs text-muted">Application photocard / slip</p></div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {settings.logo_dark_url && <img src={settings.logo_dark_url} alt="" className="h-10 w-auto" />}</header>
        <div className="mt-4 grid gap-4 sm:grid-cols-[120px_1fr]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {photo ? <img src={photo} alt="Passport" className="h-36 w-28 rounded-ctl border border-line object-cover" /> : <div className="flex h-36 w-28 items-center justify-center rounded-ctl bg-canvas text-xs text-muted">No photo</div>}
          <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">{rows.map(([k, v]) => (<div key={k} className={k === 'Programme' || k.startsWith('Faculty') ? 'col-span-2' : ''}><dt className="text-xs text-muted">{k}</dt><dd className="font-medium">{v}</dd></div>))}</dl>
        </div>
        <footer className="mt-5 flex items-end justify-between border-t border-line pt-3">
          <div><p className="text-xs text-muted">Application reference</p><p className="ref text-base font-bold">{app.ref_number}</p>
            {pay && <p className="mt-1 text-xs text-muted">Paystack ref: <span className="ref">{pay.reference}</span></p>}</div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <div className="text-center"><img src={qr} alt="Verification QR code" className="h-24 w-24" /><p className="text-[10px] text-muted">Scan to verify</p></div>
        </footer>
        {physical && (
          <section className="mt-4 rounded-ctl border border-line bg-canvas p-3 text-sm">
            <p className="font-semibold">Bring these to the HRDC Secretariat within {physical.weeks} weeks</p>
            <ul className="mt-1 list-disc space-y-0.5 pl-5">{physical.items.map((i) => <li key={i}>{i}</li>)}</ul>
            {app.physical_docs_received && <p className="mt-2 font-semibold text-success">Received by the Secretariat ✓</p>}
          </section>)}
        <div className="pointer-events-none absolute right-6 top-24 -rotate-12 rounded border-4 border-success px-3 py-1 font-heading text-2xl font-extrabold uppercase tracking-widest text-success opacity-70">Paid</div>
      </article>
    </div>
  );
}
