import type { Metadata } from 'next';
import Link from 'next/link';
import { RECORD_SERVICES, RECORD_STATUSES, RECORD_STATUS_LABEL } from '@unigate/shared';
import { PageTitle, StatusBadge } from '@unigate/ui';
import { requireArea } from '@/lib/session';
import { createAdminClient } from '@/lib/supabase/admin';

export const metadata: Metadata = { title: 'Records hub' };

export default async function Records({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireArea('records');
  const sp = await searchParams;
  const q = (sp.q ?? '').replace(/[,()%*\\]/g, ' ').trim();
  let query = createAdminClient().from('transcript_requests').select('ref_number,service_code,full_name,matric_number,status,payment_status,delivery_method,tracking_number,created_at').order('created_at', { ascending: false }).limit(200);
  if (sp.status) query = query.eq('status', sp.status);
  if (sp.service) query = query.eq('service_code', sp.service);
  if (q) query = query.or(`ref_number.ilike.%${q}%,full_name.ilike.%${q}%,matric_number.ilike.%${q}%`);
  const { data } = await query;
  return (
    <>
      <PageTitle title="Transcript & records hub" subtitle="Verify, prepare, sign and dispatch." />
      <form className="card mb-4 grid gap-3 sm:grid-cols-4" role="search">
        <div><label className="label" htmlFor="q">Search</label><input id="q" name="q" defaultValue={sp.q} className="input" placeholder="Ref, name, matric no." /></div>
        <div><label className="label" htmlFor="s">Status</label><select id="s" name="status" defaultValue={sp.status ?? ''} className="input"><option value="">All</option>{RECORD_STATUSES.map((s) => <option key={s} value={s}>{RECORD_STATUS_LABEL[s]}</option>)}</select></div>
        <div><label className="label" htmlFor="sv">Service</label><select id="sv" name="service" defaultValue={sp.service ?? ''} className="input"><option value="">All</option>{RECORD_SERVICES.map((s) => <option key={s.code} value={s.code}>{s.name}</option>)}</select></div>
        <div className="flex items-end gap-2"><button className="btn-primary btn-sm">Filter</button><Link href="/records" className="btn-ghost btn-sm">Clear</Link></div>
      </form>
      <div className="table-wrap"><table className="table"><thead><tr><th>Reference</th><th>Service</th><th>Alumnus</th><th>Delivery</th><th>Status</th><th>Payment</th><th>Date</th></tr></thead><tbody>
        {(data ?? []).map((r) => (<tr key={r.ref_number}><td><Link href={`/records/${r.ref_number}`} className="ref font-semibold text-primary underline">{r.ref_number}</Link></td>
          <td>{RECORD_SERVICES.find((s) => s.code === r.service_code)?.name ?? r.service_code}</td><td>{r.full_name}<span className="block text-xs text-muted">{r.matric_number}</span></td>
          <td className="capitalize">{r.delivery_method}{r.tracking_number && <span className="block text-xs text-muted">{r.tracking_number}</span>}</td>
          <td><StatusBadge status={r.status} label={RECORD_STATUS_LABEL[r.status]} /></td><td><StatusBadge status={r.payment_status} /></td><td>{new Date(r.created_at).toLocaleDateString('en-NG')}</td></tr>))}
        {!data?.length && <tr><td colSpan={7} className="py-8 text-center text-muted">No requests match.</td></tr>}</tbody></table></div>
    </>
  );
}
