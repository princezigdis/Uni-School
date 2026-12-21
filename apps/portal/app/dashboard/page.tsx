import type { Metadata } from 'next';
import Link from 'next/link';
import { APPLICATION_STATUS_LABEL, PIPELINE, RECORD_PIPELINE, RECORD_SERVICES, RECORD_STATUS_LABEL, formatKobo } from '@unigate/shared';
import { Alert, PageTitle, Pipeline, StatusBadge } from '@unigate/ui';
import { redirect } from 'next/navigation';
import { getGrants } from '@/lib/session';
import { createAdminClient } from '@/lib/supabase/admin';
import { LogoutButton } from '@/components/AppActions';
import { ReceiptCell } from '@/components/ReceiptCell';

export const metadata: Metadata = { title: 'My dashboard' };

export default async function Dashboard() {
  const grants = await getGrants();
  if (!grants.length) redirect('/continue');
  const appIds = grants.filter((g) => g.k === 'a').map((g) => g.id), recIds = grants.filter((g) => g.k === 'r').map((g) => g.id);
  const sb = createAdminClient();
  const none = '00000000-0000-0000-0000-000000000000';
  const [apps, recs, pays] = await Promise.all([
    sb.from('applications').select('ref_number,status,payment_status,edit_unlocked,review_note,created_at,program:programs(title,slug)').in('id', appIds.length ? appIds : [none]).order('created_at', { ascending: false }),
    sb.from('transcript_requests').select('ref_number,status,payment_status,service_code,created_at').in('id', recIds.length ? recIds : [none]).order('created_at', { ascending: false }),
    sb.from('payments').select('id,reference,amount_kobo,status,channel,paid_at,created_at,entity_type,entity_id,for_payment_id').in('entity_id', [...appIds, ...recIds, none]).order('created_at', { ascending: false }).limit(20),
  ]);

  const receiptDone = new Set((pays.data ?? []).filter((x) => x.entity_type === 'receipt' && x.status === 'success').map((x) => x.for_payment_id));
  const refOf = new Map(grants.map((g) => [g.id, g.ref]));
  const { data: rf } = await sb.from('fee_items').select('amount_naira').eq('code', 'FEE_RECEIPT').maybeSingle();
  const receiptPrice = Number(rf?.amount_naira ?? 2000);
  return (
    <div className="space-y-8">
      <PageTitle title="My dashboard" subtitle="Applications and requests opened on this device" actions={<div className="flex gap-2"><Link href="/apply" className="btn-primary">New application</Link><Link href="/records" className="btn-outline">Request records</Link></div>} />

      <section aria-labelledby="apps"><h2 id="apps" className="mb-3 font-heading text-lg font-semibold">My applications</h2>
        {!apps.data?.length ? <div className="card text-center text-muted">No applications yet. <Link href="/apply" className="font-semibold text-primary underline">Start an application</Link></div> : (
          <div className="space-y-3">
            {apps.data.map((a: any) => (
              <div key={a.ref_number} className="card space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div><p className="font-heading font-semibold">{a.program?.title}</p><p className="ref text-muted">{a.ref_number}</p></div>
                  <StatusBadge status={a.status} label={APPLICATION_STATUS_LABEL[a.status]} />
                </div>
                <Pipeline steps={PIPELINE} current={a.status === 'action_required' ? 'under_review' : a.status} labels={APPLICATION_STATUS_LABEL} />
                {a.status === 'action_required' && <Alert tone="warning"><strong>Action required.</strong> {a.review_note ?? 'A document needs your attention.'}</Alert>}
                <div className="flex flex-wrap gap-2">
                  {(a.payment_status !== 'paid' || a.status === 'form_pending') && <Link href={`/apply/${a.program?.slug}`} className="btn-primary btn-sm">{a.status === 'form_pending' ? 'Complete application form' : 'Pay application fee'}</Link>}
                  {a.edit_unlocked && <Link href={`/apply/${a.program?.slug}`} className="btn-accent btn-sm">Edit application</Link>}
                  <Link href={`/dashboard/application/${a.ref_number}`} className="btn-outline btn-sm">{a.status === 'action_required' ? 'Fix documents' : 'View details'}</Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <section aria-labelledby="recs"><h2 id="recs" className="mb-3 font-heading text-lg font-semibold">Transcripts & records</h2>
        {!recs.data?.length ? <div className="card text-center text-muted">No records requests yet.</div> : (
          <div className="space-y-3">
            {recs.data.map((r) => (
              <div key={r.ref_number} className="card space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div><p className="font-heading font-semibold">{RECORD_SERVICES.find((s) => s.code === r.service_code)?.name ?? r.service_code}</p><p className="ref text-muted">{r.ref_number}</p></div>
                  <StatusBadge status={r.status} label={RECORD_STATUS_LABEL[r.status]} />
                </div>
                <Pipeline steps={RECORD_PIPELINE} current={r.status} labels={RECORD_STATUS_LABEL} />
                <div className="flex flex-wrap gap-2"><Link href={`/dashboard/records/${r.ref_number}`} className="btn-outline btn-sm">{r.status === 'awaiting_payment' ? 'Upload documents & pay' : 'View details'}</Link></div>
              </div>
            ))}
          </div>
        )}
      </section>

      <section aria-labelledby="pays"><h2 id="pays" className="mb-3 font-heading text-lg font-semibold">Payment history</h2>
        {!pays.data?.length ? <div className="card text-center text-muted">No payments yet.</div> : (
          <div className="table-wrap"><table className="table"><thead><tr><th>Reference</th><th>Amount</th><th>Channel</th><th>Status</th><th>Date</th><th /></tr></thead>
            <tbody>{pays.data.map((p) => (
              <tr key={p.reference}><td className="ref">{p.reference}</td><td>{formatKobo(p.amount_kobo)}</td><td>{p.channel ?? '—'}</td><td><StatusBadge status={p.status} /></td>
                <td>{new Date(p.paid_at ?? p.created_at).toLocaleDateString('en-NG')}</td>
                <td>{p.status === 'success' && !['slip', 'receipt'].includes(p.entity_type) && refOf.get(p.entity_id) && <ReceiptCell reference={p.reference} refNo={refOf.get(p.entity_id)!} unlocked={receiptDone.has(p.id)} priceNaira={receiptPrice} />}</td></tr>))}</tbody></table></div>
        )}
      </section>
      <LogoutButton />
    </div>
  );
}
