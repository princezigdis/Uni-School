import type { Metadata } from 'next';
import Link from 'next/link';
import { APPLICATION_STATUSES, APPLICATION_STATUS_LABEL, CATEGORY_LABELS, CATEGORY_ORDER, can } from '@unigate/shared';
import { PageTitle, StatusBadge } from '@unigate/ui';
import { requireArea } from '@/lib/session';
import { createAdminClient } from '@/lib/supabase/admin';

export const metadata: Metadata = { title: 'Applications' };
const PAGE = 25;

export default async function Applications({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const staff = await requireArea('applications');
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page) || 1);
  const q = (sp.q ?? '').replace(/[,()%*\\]/g, ' ').trim();
  const admin = createAdminClient();

  let query = admin.from('applications').select('ref_number,status,payment_status,submitted_at,created_at,form_data,program:programs!inner(title,category,faculty)', { count: 'exact' })
    .order('created_at', { ascending: false }).range((page - 1) * PAGE, page * PAGE - 1);
  if (sp.status) query = query.eq('status', sp.status);
  if (sp.payment) query = query.eq('payment_status', sp.payment);
  if (sp.category) query = query.eq('program.category', sp.category);
  if (sp.faculty) query = query.eq('program.faculty', sp.faculty);
  if (q) query = query.or(`ref_number.ilike.%${q}%,surname_norm.ilike.%${q.toLowerCase()}%,form_data->>first_name.ilike.%${q}%,form_data->>jamb_reg_no.ilike.%${q}%,form_data->>phone.ilike.%${q}%`);
  const { data, count } = await query;
  const { data: facs } = await admin.from('programs').select('faculty');
  const faculties = Array.from(new Set((facs ?? []).map((f) => f.faculty))).sort();
  const pages = Math.max(1, Math.ceil((count ?? 0) / PAGE));
  const qs = (o: Record<string, string | number | undefined>) => new URLSearchParams(Object.entries({ ...sp, ...o }).filter(([, v]) => v !== undefined && v !== '').map(([k, v]) => [k, String(v)])).toString();

  return (
    <>
      <PageTitle title="Applications" subtitle={`${count ?? 0} matching`} actions={can(staff.role, 'applications') && (
        <div className="flex gap-2"><a className="btn-outline btn-sm" href={`/applications/export?${qs({ format: 'csv', page: undefined })}`}>Export CSV</a>
          <a className="btn-outline btn-sm" href={`/applications/export?${qs({ format: 'zip', docs: 'passport', page: undefined })}`}>Passports ZIP</a></div>)} />
      <form className="card mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-6" role="search">
        <div className="lg:col-span-2"><label className="label" htmlFor="q">Search</label><input id="q" name="q" defaultValue={sp.q} className="input" placeholder="Ref, name, JAMB no., phone" /></div>
        <div><label className="label" htmlFor="st">Status</label><select id="st" name="status" defaultValue={sp.status ?? ''} className="input"><option value="">All</option>{APPLICATION_STATUSES.map((s) => <option key={s} value={s}>{APPLICATION_STATUS_LABEL[s]}</option>)}</select></div>
        <div><label className="label" htmlFor="pm">Payment</label><select id="pm" name="payment" defaultValue={sp.payment ?? ''} className="input"><option value="">All</option><option value="paid">Paid</option><option value="unpaid">Unpaid</option><option value="refunded">Refunded</option></select></div>
        <div><label className="label" htmlFor="ct">Category</label><select id="ct" name="category" defaultValue={sp.category ?? ''} className="input"><option value="">All</option>{CATEGORY_ORDER.map((c) => <option key={c} value={c}>{CATEGORY_LABELS[c]}</option>)}</select></div>
        <div><label className="label" htmlFor="fc">Faculty</label><select id="fc" name="faculty" defaultValue={sp.faculty ?? ''} className="input"><option value="">All</option>{faculties.map((f) => <option key={f}>{f}</option>)}</select></div>
        <div className="flex items-end gap-2 lg:col-span-6"><button className="btn-primary btn-sm">Apply filters</button><Link href="/applications" className="btn-ghost btn-sm">Clear</Link></div>
      </form>
      <div className="table-wrap"><table className="table"><thead><tr><th>Reference</th><th>Applicant</th><th>Programme</th><th>Status</th><th>Payment</th><th>Submitted</th></tr></thead><tbody>
        {(data ?? []).map((a: any) => (
          <tr key={a.ref_number}><td><Link className="ref font-semibold text-primary underline" href={`/applications/${a.ref_number}`}>{a.ref_number}</Link></td>
            <td>{[a.form_data?.surname, a.form_data?.first_name].filter(Boolean).join(' ') || <span className="text-muted">—</span>}</td>
            <td>{a.program?.title}<span className="block text-xs text-muted">{a.program?.faculty}</span></td>
            <td><StatusBadge status={a.status} label={APPLICATION_STATUS_LABEL[a.status]} /></td><td><StatusBadge status={a.payment_status} /></td>
            <td>{a.submitted_at ? new Date(a.submitted_at).toLocaleDateString('en-NG') : '—'}</td></tr>))}
        {!data?.length && <tr><td colSpan={6} className="py-8 text-center text-muted">No applications match.</td></tr>}
      </tbody></table></div>
      <div className="mt-4 flex items-center justify-between text-sm">
        <span className="text-muted">Page {page} of {pages}</span>
        <div className="flex gap-2">{page > 1 && <Link className="btn-outline btn-sm" href={`?${qs({ page: page - 1 })}`}>Previous</Link>}{page < pages && <Link className="btn-outline btn-sm" href={`?${qs({ page: page + 1 })}`}>Next</Link>}</div>
      </div>
    </>
  );
}
