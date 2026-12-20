import type { Metadata } from 'next';
import Link from 'next/link';
import { CATEGORY_LABELS, CATEGORY_ORDER, can, formatNaira } from '@unigate/shared';
import { PageTitle, StatusBadge } from '@unigate/ui';
import { requireArea } from '@/lib/session';
import { createAdminClient } from '@/lib/supabase/admin';
import { Flash } from '@/components/Flash';
import { saveProgram, toggleProgram } from './actions';

export const metadata: Metadata = { title: 'Programmes' };
const local = (d: string | null) => (d ? new Date(d).toISOString().slice(0, 16) : '');

export default async function Programs({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const staff = await requireArea('forms');
  const sp = await searchParams;
  const admin = createAdminClient();
  const [{ data: programs }, { data: fees }] = await Promise.all([
    admin.from('programs').select('*, fee:fee_items(code,amount_naira)').order('category').order('title'),
    admin.from('fee_items').select('id,code,name,amount_naira').order('code'),
  ]);
  const write = can(staff.role, 'forms', 'write');
  const editing = sp.edit ? programs?.find((p) => p.id === sp.edit) : null;
  return (
    <>
      <PageTitle title="Programme manager" subtitle="Programmes, eligibility rules, quotas and open/close dates." />
      <Flash msg={sp.msg} err={sp.err} />
      {write && (
        <details open={!!editing} className="card mb-5"><summary className="cursor-pointer font-heading text-lg font-semibold">{editing ? `Edit: ${editing.title}` : 'Add a programme'}</summary>
          <form action={saveProgram} className="mt-4 grid gap-3 sm:grid-cols-2" key={editing?.id ?? 'new'}>
            {editing && <input type="hidden" name="id" value={editing.id} />}
            <div className="sm:col-span-2"><label className="label" htmlFor="t">Title</label><input id="t" name="title" className="input" required defaultValue={editing?.title} /></div>
            <div><label className="label" htmlFor="c">Code</label><input id="c" name="code" className="input ref" required defaultValue={editing?.code} /></div>
            <div><label className="label" htmlFor="sl">Slug (URL)</label><input id="sl" name="slug" className="input ref" defaultValue={editing?.slug} placeholder="auto from title" /></div>
            <div><label className="label" htmlFor="ca">Category</label><select id="ca" name="category" className="input" required defaultValue={editing?.category ?? ''}><option value="">Select…</option>{CATEGORY_ORDER.map((c) => <option key={c} value={c}>{CATEGORY_LABELS[c]}</option>)}</select></div>
            <div><label className="label" htmlFor="fe">Application fee</label><select id="fe" name="fee_item_id" className="input" defaultValue={editing?.fee_item_id ?? ''}><option value="">None (not payable)</option>{fees?.map((f) => <option key={f.id} value={f.id}>{f.name} ({formatNaira(Number(f.amount_naira))})</option>)}</select></div>
            <div><label className="label" htmlFor="fa">Faculty</label><input id="fa" name="faculty" className="input" required defaultValue={editing?.faculty} /></div>
            <div><label className="label" htmlFor="de">Department</label><input id="de" name="department" className="input" required defaultValue={editing?.department} /></div>
            <div><label className="label" htmlFor="sm">Study modes (comma separated)</label><input id="sm" name="study_modes" className="input" defaultValue={(editing?.study_modes ?? ['Full-Time']).join(', ')} /></div>
            <div><label className="label" htmlFor="se">Session label</label><input id="se" name="session_label" className="input" defaultValue={editing?.session_label ?? '2026/2027'} /></div>
            <div><label className="label" htmlFor="qu">Quota</label><input id="qu" name="quota" type="number" min={0} className="input" defaultValue={editing?.quota ?? ''} /></div>
            <label className="flex items-end gap-2 pb-2 text-sm"><input type="checkbox" name="is_active" defaultChecked={editing?.is_active ?? true} /> Open for applications</label>
            <div><label className="label" htmlFor="oa">Opens at</label><input id="oa" name="opens_at" type="datetime-local" className="input" defaultValue={local(editing?.opens_at ?? null)} /></div>
            <div><label className="label" htmlFor="ca2">Closes at (blank = session close)</label><input id="ca2" name="closes_at" type="datetime-local" className="input" defaultValue={local(editing?.closes_at ?? null)} /></div>
            <div className="sm:col-span-2"><label className="label" htmlFor="rj">Eligibility requirements (JSON)</label>
              <textarea id="rj" name="requirements_json" rows={8} className="input ref" defaultValue={JSON.stringify(editing?.requirements_json ?? {}, null, 2)} />
              <p className="hint">Keys used by the checker: min_utme_score, olevel.{'{'}min_credits, required[], max_sittings{'}'}, jamb_subjects[], entry_qualifications[], min_class, min_degree_class, hnd_min_class, min_cgpa, cgpa_scale, work_experience_years, requires_nysc, referees, research_proposal, open.</p></div>
            <div className="flex gap-2 sm:col-span-2"><button className="btn-primary">Save programme</button>{editing && <Link href="/programs" className="btn-outline">Cancel</Link>}</div>
          </form></details>)}
      <div className="table-wrap"><table className="table"><thead><tr><th>Programme</th><th>Category</th><th>Faculty</th><th>Fee</th><th>Status</th><th /></tr></thead><tbody>
        {(programs ?? []).map((p: any) => (<tr key={p.id}><td className="font-medium">{p.title}<span className="ref block text-xs text-muted">{p.code} · /{p.slug}</span></td><td>{CATEGORY_LABELS[p.category as keyof typeof CATEGORY_LABELS]}</td><td>{p.faculty}</td>
          <td>{p.fee ? formatNaira(Number(p.fee.amount_naira)) : <span className="text-danger">None</span>}</td><td><StatusBadge status={p.is_active ? 'success' : 'neutral'} label={p.is_active ? 'Open' : 'Archived'} /></td>
          <td className="whitespace-nowrap">{write && <div className="flex gap-2"><Link className="btn-outline btn-sm" href={`/programs?edit=${p.id}`}>Edit</Link>
            <form action={toggleProgram}><input type="hidden" name="id" value={p.id} /><input type="hidden" name="active" value={p.is_active ? '0' : '1'} /><button className="btn-ghost btn-sm">{p.is_active ? 'Archive' : 'Restore'}</button></form></div>}</td></tr>))}</tbody></table></div>
    </>
  );
}
