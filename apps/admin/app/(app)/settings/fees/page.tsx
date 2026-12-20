import type { Metadata } from 'next';
import { can } from '@unigate/shared';
import { PageTitle } from '@unigate/ui';
import { requireArea } from '@/lib/session';
import { createAdminClient } from '@/lib/supabase/admin';
import { Flash } from '@/components/Flash';
import { createFee, saveFee } from '../actions';

export const metadata: Metadata = { title: 'Fees & pricing' };

export default async function Fees({ searchParams }: { searchParams: Promise<{ msg?: string; err?: string }> }) {
  const staff = await requireArea('fees');
  const sp = await searchParams;
  const { data } = await createAdminClient().from('fee_items').select('*').order('category').order('code');
  const write = can(staff.role, 'fees', 'write');
  return (
    <>
      <PageTitle title="Fees & online pricing" subtitle="These amounts are the only prices Paystack ever charges. Browsers cannot change them." />
      <Flash msg={sp.msg} err={sp.err} />
      <div className="table-wrap"><table className="table"><thead><tr><th>Item</th><th>Amount (₦)</th><th>Applicant pays Paystack fee</th><th>Active</th><th /></tr></thead><tbody>
        {(data ?? []).map((f) => (
          <tr key={f.id}><td><span className="font-medium">{f.name}</span><span className="ref block text-xs text-muted">{f.code} · {f.category}</span></td>
            <td colSpan={4}><form action={saveFee} className="flex flex-wrap items-center gap-3"><input type="hidden" name="id" value={f.id} />
              <input name="amount_naira" type="number" min={0} step="0.01" defaultValue={Number(f.amount_naira)} className="input !w-32" aria-label={`${f.code} amount`} disabled={!write} />
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="pass_gateway_fee" defaultChecked={f.pass_gateway_fee} disabled={!write} /> Pass fee</label>
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="is_active" defaultChecked={f.is_active} disabled={!write} /> Active</label>
              {write && <button className="btn-outline btn-sm">Save</button>}</form></td></tr>))}</tbody></table></div>
      {write && <section className="card mt-5"><h2 className="mb-3 font-heading text-lg font-semibold">Add a fee item</h2>
        <form action={createFee} className="grid gap-3 sm:grid-cols-4"><div><label className="label">Code</label><input name="code" className="input ref" placeholder="FEE_NEW_ITEM" required /></div><div><label className="label">Name</label><input name="name" className="input" required /></div>
          <div><label className="label">Amount (₦)</label><input name="amount_naira" type="number" min={0} step="0.01" className="input" required /></div>
          <div><label className="label">Category</label><select name="category" className="input"><option value="admission">Admission</option><option value="records">Records</option><option value="other">Other</option></select></div>
          <div className="sm:col-span-4"><button className="btn-primary btn-sm">Add fee</button></div></form></section>}
    </>
  );
}
