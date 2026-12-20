import type { Metadata } from 'next';
import { can } from '@unigate/shared';
import { PageTitle, StatusBadge } from '@unigate/ui';
import { requireArea } from '@/lib/session';
import { createAdminClient } from '@/lib/supabase/admin';
import { Flash } from '@/components/Flash';
import { deleteBanner, saveBanner } from '../actions';

export const metadata: Metadata = { title: 'Banners' };
const local = (d: string | null) => (d ? new Date(d).toISOString().slice(0, 16) : '');

function BannerForm({ b }: { b?: any }) {
  return (
    <form action={saveBanner} className="grid gap-3 sm:grid-cols-2">
      {b && <input type="hidden" name="id" value={b.id} />}
      <div><label className="label">Title</label><input name="title" className="input" required defaultValue={b?.title} /></div>
      <div><label className="label">Style</label><select name="style" className="input" defaultValue={b?.style ?? 'info'}>{['info', 'warning', 'success', 'danger'].map((x) => <option key={x}>{x}</option>)}</select></div>
      <div className="sm:col-span-2"><label className="label">Message</label><input name="message" className="input" required defaultValue={b?.message} /></div>
      <div><label className="label">Button label</label><input name="cta_label" className="input" defaultValue={b?.cta_label ?? ''} /></div>
      <div><label className="label">Button link</label><input name="cta_url" className="input" placeholder="/programs or https://…" defaultValue={b?.cta_url ?? ''} /></div>
      <div><label className="label">Shows from</label><input type="datetime-local" name="starts_at" className="input" defaultValue={local(b?.starts_at)} /></div>
      <div><label className="label">Hides after</label><input type="datetime-local" name="ends_at" className="input" defaultValue={local(b?.ends_at)} /></div>
      <div><label className="label">Order</label><input type="number" name="sort_order" className="input" defaultValue={b?.sort_order ?? 0} /></div>
      <label className="flex items-end gap-2 pb-2 text-sm"><input type="checkbox" name="is_active" defaultChecked={b?.is_active ?? true} /> Active</label>
      <div className="sm:col-span-2"><button className="btn-primary btn-sm">{b ? 'Save' : 'Create banner'}</button></div>
    </form>
  );
}

export default async function Banners({ searchParams }: { searchParams: Promise<{ msg?: string; err?: string }> }) {
  const staff = await requireArea('branding');
  const sp = await searchParams;
  const { data } = await createAdminClient().from('banners').select('*').order('sort_order');
  const write = can(staff.role, 'branding', 'write');
  return (
    <>
      <PageTitle title="Banners & notices" subtitle="Announcement bars shown at the top of the public site. Schedule them with start and end times." />
      <Flash msg={sp.msg} err={sp.err} />
      {write && <section className="card mb-5"><h2 className="mb-3 font-heading text-lg font-semibold">New banner</h2><BannerForm /></section>}
      <div className="space-y-3">{(data ?? []).map((b) => (
        <details key={b.id} className="card"><summary className="flex cursor-pointer flex-wrap items-center justify-between gap-2"><span className="font-medium">{b.title} <span className="text-sm font-normal text-muted">· {b.message}</span></span><span className="flex gap-2"><StatusBadge status={b.is_active ? 'success' : 'neutral'} label={b.is_active ? 'Active' : 'Paused'} /><StatusBadge status="info" label={b.style} /></span></summary>
          <div className="mt-4 space-y-3">{write ? <><BannerForm b={b} /><form action={deleteBanner}><input type="hidden" name="id" value={b.id} /><button className="btn-danger btn-sm">Delete</button></form></> : <p className="text-sm text-muted">Read only.</p>}</div></details>))}
        {!data?.length && <div className="card text-center text-muted">No banners yet.</div>}</div>
    </>
  );
}
