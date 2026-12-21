import type { Metadata } from 'next';
import Link from 'next/link';
import { revalidatePath } from 'next/cache';
import { APPLICATION_STATUS_LABEL, PIPELINE, RECORD_PIPELINE, RECORD_SERVICES, RECORD_STATUS_LABEL, formatKobo } from '@unigate/shared';
import { Alert, PageTitle, Pipeline, StatusBadge } from '@unigate/ui';
import { requireUser } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { PayButton } from '@/components/PayButton';

export const metadata: Metadata = { title: 'My dashboard' };

export default async function Dashboard() {
  const user = await requireUser('/dashboard');
  const sb = await createClient();
  const [apps, recs, pays, notes] = await Promise.all([
    sb.from('applications').select('ref_number,status,payment_status,edit_unlocked,review_note,created_at,program:programs(title,slug)').order('created_at', { ascending: false }),
    sb.from('transcript_requests').select('ref_number,status,payment_status,service_code,created_at').order('created_at', { ascending: false }),
    sb.from('payments').select('reference,amount_kobo,status,channel,paid_at,created_at,entity_type').order('created_at', { ascending: false }).limit(20),
    sb.from('notifications').select('id,title,body,link,created_at').is('read_at', null).order('created_at', { ascending: false }).limit(5),
  ]);

  async function markRead() { 'use server'; const c = await createClient(); await c.from('notifications').update({ read_at: new Date().toISOString() }).is('read_at', null); revalidatePath('/dashboard'); }

  return (
    <div className="space-y-8">
      <PageTitle title="My dashboard" subtitle={user.email ?? ''} actions={
        <div className="flex gap-2"><Link href="/programs" className="btn-primary">New application</Link><Link href="/records" className="btn-outline">Request records</Link></div>} />

      {!!notes.data?.length && (
        <section className="space-y-2" aria-label="Notifications">
          {notes.data.map((n) => (<Alert key={n.id} tone="info"><strong>{n.title}.</strong> {n.body} {n.link && <Link href={n.link} className="font-semibold underline">View</Link>}</Alert>))}
          <form action={markRead}><button className="text-xs font-semibold text-primary underline">Mark all as read</button></form>
        </section>
      )}

      <section aria-labelledby="apps"><h2 id="apps" className="mb-3 font-heading text-lg font-semibold">My applications</h2>
        {!apps.data?.length ? <div className="card text-center text-muted">No applications yet. <Link href="/programs" className="font-semibold text-primary underline">Find a programme</Link></div> : (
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
                <td>{p.status === 'success' && <Link className="text-primary underline" href={`/dashboard/receipt/${p.reference}`}>Receipt</Link>}</td></tr>))}</tbody></table></div>
        )}
      </section>
      <form action="/auth/signout" method="post"><button className="btn-ghost btn-sm">Log out</button></form>
    </div>
  );
}
