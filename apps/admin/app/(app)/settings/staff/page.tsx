import type { Metadata } from 'next';
import { ROLE_LABEL, can, type Role } from '@unigate/shared';
import { PageTitle, StatusBadge } from '@unigate/ui';
import { requireArea } from '@/lib/session';
import { createAdminClient } from '@/lib/supabase/admin';
import { Flash } from '@/components/Flash';
import { addStaff, resetStaff2fa, updateStaff } from '../actions';

export const metadata: Metadata = { title: 'Staff & roles' };

export default async function Staff({ searchParams }: { searchParams: Promise<{ msg?: string; err?: string }> }) {
  const me = await requireArea('staff');
  const sp = await searchParams;
  const { data } = await createAdminClient().from('admin_users').select('*').order('created_at');
  const write = can(me.role, 'staff', 'write');
  const roles = Object.keys(ROLE_LABEL) as Role[];
  return (
    <>
      <PageTitle title="Staff & roles" subtitle="Invite staff and control what each role can do." />
      <Flash msg={sp.msg} err={sp.err} />
      {write && <section className="card mb-5"><h2 className="mb-3 font-heading text-lg font-semibold">Invite staff</h2>
        <form action={addStaff} className="grid gap-3 sm:grid-cols-4"><div><label className="label">Full name</label><input name="full_name" className="input" required /></div><div><label className="label">Email</label><input name="email" type="email" className="input" required /></div>
          <div><label className="label">Role</label><select name="role" className="input">{roles.map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}</select></div><div className="flex items-end"><button className="btn-primary w-full">Add &amp; invite</button></div></form></section>}
      <div className="table-wrap"><table className="table"><thead><tr><th>Name</th><th>Role</th><th>Status</th><th>Signed in</th><th /></tr></thead><tbody>
        {(data ?? []).map((m) => (<tr key={m.id}><td className="font-medium">{m.full_name}<span className="block text-xs text-muted">{m.email}</span></td>
          <td colSpan={4}>{write ? <form action={updateStaff} className="flex flex-wrap items-center gap-3"><input type="hidden" name="id" value={m.id} />
            <select name="role" defaultValue={m.role} className="input !w-48" aria-label="Role">{roles.map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}</select>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="is_active" defaultChecked={m.is_active} /> Active</label>
            <span className="text-xs text-muted">{m.user_id ? 'Yes' : 'Not yet'}</span><button className="btn-outline btn-sm">Save</button></form>
            : <span className="flex items-center gap-3"><StatusBadge status="info" label={ROLE_LABEL[m.role as Role]} /><StatusBadge status={m.is_active ? 'success' : 'neutral'} label={m.is_active ? 'Active' : 'Inactive'} /></span>}
            {write && <form action={resetStaff2fa} className="mt-2"><input type="hidden" name="id" value={m.id} /><button className="text-xs text-danger underline">Reset 2FA</button></form>}</td></tr>))}</tbody></table></div>
      <section className="card mt-5"><h2 className="mb-2 font-heading text-lg font-semibold">What each role can do</h2><p className="text-sm text-muted">Super admin: everything. Admissions officer: review applications. Records officer: process transcripts. Finance: edit fees, view and export the ledger. Auditor: read-only everywhere.</p></section>
    </>
  );
}
