import type { Metadata } from 'next';
import QRCode from 'qrcode';
import { notFound, redirect } from 'next/navigation';
import { formatKobo } from '@unigate/shared';
import { getGrants } from '@/lib/session';
import { createAdminClient } from '@/lib/supabase/admin';
import { getPublicConfig, portalUrl } from '@/lib/config';
import { PrintButton } from '@/components/AppActions';

export const metadata: Metadata = { title: 'Payment receipt', robots: { index: false } };

export default async function Receipt({ params }: { params: Promise<{ reference: string }> }) {
  const { reference } = await params;
  const ids = (await getGrants()).map((g) => g.id);
  if (!ids.length) redirect('/continue');
  const sb = createAdminClient();
  const { data: p } = await sb.from('payments').select('*, fee:fee_items(name)').eq('reference', reference).maybeSingle();
  if (!p || p.status !== 'success' || !ids.includes(p.entity_id) || ['slip', 'receipt'].includes(p.entity_type)) notFound();
  const { data: paidReceipt } = await sb.from('payments').select('id').eq('for_payment_id', p.id).eq('status', 'success').limit(1);
  if (!paidReceipt?.length) redirect('/dashboard');
  const [{ settings }, qr] = await Promise.all([getPublicConfig(), QRCode.toDataURL(`${portalUrl()}/verify/${reference}`, { margin: 1, width: 140 })]);
  return (
    <div className="mx-auto max-w-lg space-y-4">
      <PrintButton />
      <article className="relative rounded-card border border-line bg-white p-6">
        <p className="font-heading text-lg font-bold text-primary">{settings.site_name}</p><p className="text-xs text-muted">Official payment receipt</p>
        <dl className="mt-4 space-y-2 text-sm">
          {[['Reference', p.reference], ['Paid by', p.payer_email ?? ''], ['Item', (p as any).fee?.name ?? p.entity_type], ['Amount', formatKobo(p.amount_kobo)], ['Payment fee included', formatKobo(p.gateway_fee_kobo)], ['Channel', p.channel ?? '—'], ['Paid on', new Date(p.paid_at ?? p.created_at).toLocaleString('en-NG')]].map(([k, v]) => (
            <div key={k} className="flex justify-between gap-4 border-b border-line pb-1"><dt className="text-muted">{k}</dt><dd className="ref text-right font-medium">{v}</dd></div>))}
        </dl>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <div className="mt-4 flex items-end justify-between"><div className="rounded border-2 border-success px-3 py-1 font-heading text-lg font-extrabold uppercase text-success">Paid</div><img src={qr} alt="Verification QR" className="h-20 w-20" /></div>
      </article>
    </div>
  );
}
