import type { Metadata } from 'next';
import { CATEGORY_LABELS, formatKobo, formatNaira, type Category } from '@unigate/shared';
import { PageTitle, Stat, StatusBadge } from '@unigate/ui';
import { requireStaff } from '@/lib/session';
import { createAdminClient } from '@/lib/supabase/admin';
import { RevenueChart } from '@/components/RevenueChart';

export const metadata: Metadata = { title: 'Overview' };

const sum = (rows: { amount_kobo: number }[] | null) => (rows ?? []).reduce((s, r) => s + Number(r.amount_kobo), 0);

export default async function Overview() {
  await requireStaff();
  const admin = createAdminClient();
  const since = new Date(Date.now() - 29 * 86400000); since.setHours(0, 0, 0, 0);
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const head = { count: 'exact' as const, head: true };
  const [todayApps, paidApps, unpaidApps, pendingReview, pendingRecs, allPay, recentPay, hooks, statusRows] = await Promise.all([
    admin.from('applications').select('id', head).gte('created_at', today.toISOString()),
    admin.from('applications').select('id', head).eq('payment_status', 'paid'),
    admin.from('applications').select('id', head).neq('payment_status', 'paid').neq('status', 'draft'),
    admin.from('applications').select('id', head).in('status', ['submitted', 'under_review']),
    admin.from('transcript_requests').select('id', head).in('status', ['paid', 'verifying', 'preparing', 'signed']),
    admin.from('payments').select('amount_kobo').eq('status', 'success'),
    admin.from('payments').select('amount_kobo,paid_at,entity_type,entity_id').eq('status', 'success').gte('paid_at', since.toISOString()).limit(5000),
    admin.from('webhook_events').select('event_type,reference,processed_at').order('processed_at', { ascending: false }).limit(8),
    admin.from('applications').select('status'),
  ]);

  // 30-day revenue
  const byDay = new Map<string, number>();
  for (let i = 0; i < 30; i++) { const d = new Date(since.getTime() + i * 86400000); byDay.set(d.toISOString().slice(0, 10), 0); }
  for (const p of recentPay.data ?? []) { const k = String(p.paid_at).slice(0, 10); if (byDay.has(k)) byDay.set(k, byDay.get(k)! + Number(p.amount_kobo) / 100); }
  const days = [...byDay].map(([k, v]) => ({ label: k.slice(5), naira: v }));

  // Revenue by category
  const appIds = (recentPay.data ?? []).filter((p) => p.entity_type === 'application').map((p) => p.entity_id);
  const catByApp = new Map<string, string>();
  if (appIds.length) {
    const { data } = await admin.from('applications').select('id,program:programs(category)').in('id', appIds.slice(0, 1000));
    for (const a of (data ?? []) as any[]) catByApp.set(a.id, a.program?.category);
  }
  const byCat = new Map<string, number>();
  for (const p of recentPay.data ?? []) {
    const c = p.entity_type === 'application' ? CATEGORY_LABELS[catByApp.get(p.entity_id) as Category] ?? 'Other' : p.entity_type === 'transcript' ? 'Transcripts & records' : p.entity_type === 'edit_fee' ? 'Edit fees' : 'Slips & receipts';
    byCat.set(c, (byCat.get(c) ?? 0) + Number(p.amount_kobo));
  }
  const funnel = ['draft', 'awaiting_payment', 'form_pending', 'submitted', 'under_review', 'action_required', 'verified', 'admitted', 'rejected']
    .map((s) => [s, (statusRows.data ?? []).filter((r) => r.status === s).length] as const);

  return (
    <>
      <PageTitle title="Overview" subtitle="Live numbers from the database." />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-6">
        <Stat label="Applications today" value={todayApps.count ?? 0} />
        <Stat label="Total revenue" value={formatKobo(sum(allPay.data))} tone="success" />
        <Stat label="Paid applications" value={paidApps.count ?? 0} tone="success" />
        <Stat label="Unpaid (started)" value={unpaidApps.count ?? 0} tone="warning" />
        <Stat label="Pending reviews" value={pendingReview.count ?? 0} tone="warning" />
        <Stat label="Pending records" value={pendingRecs.count ?? 0} tone="warning" />
      </div>
      <div className="mt-5 grid gap-5 xl:grid-cols-3">
        <section className="card xl:col-span-2"><h2 className="mb-2 font-heading text-lg font-semibold">Revenue, last 30 days</h2><RevenueChart days={days} /></section>
        <section className="card"><h2 className="mb-2 font-heading text-lg font-semibold">Revenue by category</h2>
          {byCat.size === 0 ? <p className="text-sm text-muted">No payments in the last 30 days.</p> : (
            <ul className="space-y-2 text-sm">{[...byCat].sort((a, b) => b[1] - a[1]).map(([k, v]) => (<li key={k} className="flex justify-between gap-3"><span>{k}</span><span className="font-semibold">{formatKobo(v)}</span></li>))}</ul>)}
        </section>
        <section className="card"><h2 className="mb-2 font-heading text-lg font-semibold">Application funnel</h2>
          <ul className="space-y-1 text-sm">{funnel.map(([s, n]) => (<li key={s} className="flex items-center justify-between"><StatusBadge status={s} /><span className="font-semibold">{n}</span></li>))}</ul></section>
        <section className="card xl:col-span-2"><h2 className="mb-2 font-heading text-lg font-semibold">Recent webhook activity</h2>
          {!hooks.data?.length ? <p className="text-sm text-muted">No webhooks received yet.</p> : (
            <div className="table-wrap"><table className="table"><thead><tr><th>Event</th><th>Reference</th><th>Received</th></tr></thead><tbody>
              {hooks.data.map((h) => (<tr key={h.reference + h.event_type}><td>{h.event_type}</td><td className="ref">{h.reference}</td><td>{new Date(h.processed_at).toLocaleString('en-NG')}</td></tr>))}</tbody></table></div>)}
        </section>
      </div>
    </>
  );
}
