import type { Metadata } from 'next';
import Link from 'next/link';
import { can, formatKobo } from '@unigate/shared';
import { PageTitle, StatusBadge } from '@unigate/ui';
import { requireArea } from '@/lib/session';
import { createAdminClient } from '@/lib/supabase/admin';
import { Flash } from '@/components/Flash';
import { reverify } from './actions';

export const metadata: Metadata = { title: 'Paystack ledger' };

export default async function Payments({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const staff = await requireArea('payments');
  const sp = await searchParams;
  const admin = createAdminClient();
  const q = (sp.q ?? '').replace(/[,()%*\\]/g, ' ').trim();
  let query = admin.from('payments').select('*').order('created_at', { ascending: false }).limit(200);
  if (sp.status) query = query.eq('status', sp.status);
  if (q) {
    if (/^(APP|REC)-/i.test(q)) {
      const t = q.toUpperCase().startsWith('APP') ? 'applications' : 'transcript_requests';
      const { data: ent } = await admin.from(t).select('id').eq('ref_number', q.toUpperCase()).maybeSingle();
      query = query.eq('entity_id', ent?.id ?? '00000000-0000-0000-0000-000000000000');
    } else query = query.ilike('reference', `%${q}%`);
  }
  const [{ data }, { data: totals }] = await Promise.all([query, admin.from('payments').select('status,amount_kobo')]);
  const byStatus = new Map<string, { n: number; kobo: number }>();
  for (const t of totals ?? []) { const c = byStatus.get(t.status) ?? { n: 0, kobo: 0 }; byStatus.set(t.status, { n: c.n + 1, kobo: c.kobo + Number(t.amount_kobo) }); }
  const write = can(staff.role, 'payments', 'write');
  return (
    <>
      <PageTitle title="Paystack revenue ledger" subtitle="Every transaction. Re-verify against Paystack when something looks wrong." actions={<a className="btn-outline btn-sm" href={`/payments/export?${new URLSearchParams({ ...(sp.status ? { status: sp.status } : {}), ...(q ? { q } : {}) })}`}>Export CSV</a>} />
      <Flash msg={sp.msg} err={sp.err} />
      <div className="mb-4 flex flex-wrap gap-2 text-sm">{['success', 'pending', 'failed', 'abandoned', 'reversed'].map((s) => (<span key={s} className="card !p-3"><StatusBadge status={s} /> <strong className="ml-2">{byStatus.get(s)?.n ?? 0}</strong> <span className="text-muted">· {formatKobo(byStatus.get(s)?.kobo ?? 0)}</span></span>))}</div>
      <form className="card mb-4 grid gap-3 sm:grid-cols-4" role="search">
        <div className="sm:col-span-2"><label className="label" htmlFor="q">Search reference or APP/REC number</label><input id="q" name="q" defaultValue={sp.q} className="input ref" /></div>
        <div><label className="label" htmlFor="st">Status</label><select id="st" name="status" defaultValue={sp.status ?? ''} className="input"><option value="">All</option>{['success', 'pending', 'failed', 'abandoned', 'reversed'].map((s) => <option key={s}>{s}</option>)}</select></div>
        <div className="flex items-end gap-2"><button className="btn-primary btn-sm">Filter</button><Link href="/payments" className="btn-ghost btn-sm">Clear</Link></div>
      </form>
      <div className="table-wrap"><table className="table"><thead><tr><th>Reference</th><th>Type</th><th>Amount</th><th>Fee</th><th>Channel</th><th>Status</th><th>Date</th><th /></tr></thead><tbody>
        {(data ?? []).map((p) => (
          <tr key={p.id}><td className="ref">{p.reference}<details className="mt-1"><summary className="cursor-pointer text-xs text-primary">Payload</summary><pre className="mt-1 max-h-48 max-w-xs overflow-auto rounded bg-canvas p-2 text-[10px]">{JSON.stringify(p.paystack_metadata, null, 1).slice(0, 2500)}</pre></details></td>
            <td>{p.entity_type}</td><td className="font-semibold">{formatKobo(p.amount_kobo)}</td><td>{formatKobo(p.gateway_fee_kobo)}</td><td>{p.channel ?? '—'}</td><td><StatusBadge status={p.status} /></td>
            <td>{new Date(p.paid_at ?? p.created_at).toLocaleString('en-NG')}</td>
            <td>{write && p.status !== 'success' && <form action={reverify}><input type="hidden" name="reference" value={p.reference} /><button className="btn-outline btn-sm">Re-verify</button></form>}</td></tr>))}
        {!data?.length && <tr><td colSpan={8} className="py-8 text-center text-muted">No payments.</td></tr>}</tbody></table></div>
    </>
  );
}
