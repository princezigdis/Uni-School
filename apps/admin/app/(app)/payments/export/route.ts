import { NextResponse } from 'next/server';
import { toCsv } from '@unigate/shared';
import { requireArea } from '@/lib/session';
import { createAdminClient } from '@/lib/supabase/admin';
import { audit } from '@/lib/audit';

export async function GET(req: Request) {
  const staff = await requireArea('payments');
  const sp = new URL(req.url).searchParams;
  let query = createAdminClient().from('payments').select('reference,entity_type,entity_id,base_amount_kobo,gateway_fee_kobo,amount_kobo,currency,status,channel,paid_at,created_at').order('created_at', { ascending: false }).limit(20000);
  if (sp.get('status')) query = query.eq('status', sp.get('status')!);
  if (sp.get('q')) query = query.ilike('reference', `%${sp.get('q')!.replace(/[,()%*\\]/g, ' ')}%`);
  const { data } = await query;
  await audit(staff, 'payments.export', 'payments', null, null, { count: data?.length ?? 0 });
  const csv = toCsv((data ?? []).map((p) => ({ ...p, base_naira: p.base_amount_kobo / 100, gateway_fee_naira: p.gateway_fee_kobo / 100, amount_naira: p.amount_kobo / 100 })),
    ['reference', 'entity_type', 'entity_id', 'base_naira', 'gateway_fee_naira', 'amount_naira', 'currency', 'status', 'channel', 'paid_at', 'created_at']);
  return new NextResponse(csv, { headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="paystack-ledger-${new Date().toISOString().slice(0, 10)}.csv"` } });
}
