import type { Metadata } from 'next';
import { can } from '@unigate/shared';
import { PageTitle } from '@unigate/ui';
import { requireArea } from '@/lib/session';
import { createAdminClient } from '@/lib/supabase/admin';
import { Flash } from '@/components/Flash';
import { deleteFaq, saveFaq, saveSession } from '../actions';

export const metadata: Metadata = { title: 'FAQs & sessions' };
const local = (d: string | null) => (d ? new Date(d).toISOString().slice(0, 16) : '');

export default async function Content({ searchParams }: { searchParams: Promise<{ msg?: string; err?: string }> }) {
  const staff = await requireArea('branding');
  const sp = await searchParams; const write = can(staff.role, 'branding', 'write');
  const admin = createAdminClient();
  const [{ data: faqs }, { data: sessions }] = await Promise.all([admin.from('faqs').select('*').order('sort_order'), admin.from('admission_sessions').select('*').order('closes_at', { ascending: false })]);
  const SessionForm = ({ x }: { x?: any }) => (<form action={saveSession} className="grid gap-3 sm:grid-cols-4">{x && <input type="hidden" name="id" value={x.id} />}
    <div><label className="label">Label</label><input name="label" className="input" required defaultValue={x?.label} placeholder="2027/2028 Session" /></div>
    <div><label className="label">Opens</label><input type="datetime-local" name="opens_at" className="input" defaultValue={local(x?.opens_at)} /></div>
    <div><label className="label">Closes</label><input type="datetime-local" name="closes_at" className="input" required defaultValue={local(x?.closes_at)} /></div>
    <div className="flex items-end gap-3"><label className="flex items-center gap-2 pb-3 text-sm"><input type="checkbox" name="is_active" defaultChecked={x?.is_active ?? true} /> Active</label><button className="btn-primary btn-sm mb-2">Save</button></div></form>);
  const FaqForm = ({ x }: { x?: any }) => (<form action={saveFaq} className="grid gap-3 sm:grid-cols-4">{x && <input type="hidden" name="id" value={x.id} />}
    <div className="sm:col-span-3"><label className="label">Question</label><input name="question" className="input" required defaultValue={x?.question} /></div>
    <div><label className="label">Category</label><input name="category" className="input" defaultValue={x?.category ?? 'General'} /></div>
    <div className="sm:col-span-4"><label className="label">Answer</label><textarea name="answer" rows={3} className="input" required defaultValue={x?.answer} /></div>
    <div><label className="label">Order</label><input type="number" name="sort_order" className="input" defaultValue={x?.sort_order ?? 0} /></div>
    <label className="flex items-end gap-2 pb-3 text-sm"><input type="checkbox" name="is_active" defaultChecked={x?.is_active ?? true} /> Visible</label>
    <div className="flex items-end gap-2 sm:col-span-2 pb-1"><button className="btn-primary btn-sm">Save</button></div></form>);
  return (
    <>
      <PageTitle title="FAQs & admission sessions" subtitle="The countdown on the home page follows the nearest active session." />
      <Flash msg={sp.msg} err={sp.err} />
      <section className="card mb-5"><h2 className="mb-3 font-heading text-lg font-semibold">Admission sessions</h2>
        {write && <details className="mb-3"><summary className="cursor-pointer text-sm font-semibold text-primary">+ New session</summary><div className="mt-3"><SessionForm /></div></details>}
        <div className="space-y-2">{(sessions ?? []).map((x) => (<details key={x.id} className="rounded-card border border-line p-3"><summary className="cursor-pointer text-sm font-medium">{x.label} <span className="font-normal text-muted">· closes {new Date(x.closes_at).toLocaleString('en-NG')}{!x.is_active && ' · paused'}</span></summary>{write && <div className="mt-3"><SessionForm x={x} /></div>}</details>))}</div></section>
      <section className="card"><h2 className="mb-3 font-heading text-lg font-semibold">FAQs</h2>
        {write && <details className="mb-3"><summary className="cursor-pointer text-sm font-semibold text-primary">+ New FAQ</summary><div className="mt-3"><FaqForm /></div></details>}
        <div className="space-y-2">{(faqs ?? []).map((x) => (<details key={x.id} className="rounded-card border border-line p-3"><summary className="cursor-pointer text-sm font-medium">{x.question} <span className="font-normal text-muted">· {x.category}{!x.is_active && ' · hidden'}</span></summary>
          {write && <div className="mt-3 space-y-3"><FaqForm x={x} /><form action={deleteFaq}><input type="hidden" name="id" value={x.id} /><button className="btn-danger btn-sm">Delete</button></form></div>}</details>))}</div></section>
    </>
  );
}
