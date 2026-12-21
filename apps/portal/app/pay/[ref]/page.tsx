import type { Metadata } from 'next';
import Link from 'next/link';
import { computeCharge, nairaToKobo } from '@unigate/shared';
import { Alert } from '@unigate/ui';
import { createAdminClient } from '@/lib/supabase/admin';
import { getCatalog, getPublicConfig, programIsOpen } from '@/lib/config';
import { hasGrant } from '@/lib/session';
import { ConfirmPay } from '@/components/ConfirmPay';

export const metadata: Metadata = { title: 'Pay application fee', robots: { index: false } };
const mask = (s?: string) => (s ? `${s.trim()[0]?.toUpperCase() ?? ''}${'*'.repeat(Math.max(2, Math.min(6, s.trim().length - 1)))}` : '');

export default async function PayRef({ params, searchParams }: { params: Promise<{ ref: string }>; searchParams: Promise<{ new?: string }> }) {
  const [{ ref }, sp] = await Promise.all([params, searchParams]);
  const box = (c: React.ReactNode) => <div className="mx-auto max-w-md space-y-3 rounded-[20px] bg-white p-4 shadow-lg">{c}</div>;
  if (!/^\d{10}$/.test(ref)) return box(<><Alert tone="danger">That is not a valid reference number.</Alert><Link href="/pay" className="btn-primary w-full">Try again</Link></>);
  const { data: app } = await createAdminClient().from('applications').select('ref_number,payment_status,form_data,program_id').eq('ref_number', ref).maybeSingle();
  if (!app) return box(<><Alert tone="danger">Reference number not found.</Alert><Link href="/pay" className="btn-primary w-full">Try again</Link></>);
  if (app.payment_status === 'paid') return box(<><Alert tone="success">The application fee for this reference number has been paid.</Alert><Link href="/continue" className="btn-primary w-full">Continue application</Link></>);
  const { programs } = await getCatalog();
  const program = programs.find((p) => p.id === app.program_id);
  if (!program) return box(<Alert tone="danger">This programme is no longer available.</Alert>);
  const { session } = await getPublicConfig();
  const open = programIsOpen(program, session?.closes_at);
  if (!open.open) return box(<Alert tone="warning">{open.reason}</Alert>);
  const c = program.fee ? computeCharge(nairaToKobo(program.fee.amount_naira), program.fee.pass_gateway_fee) : null;
  const fd = (app.form_data ?? {}) as Record<string, string>;
  const mine = !!(await hasGrant('a', ref));
  return <ConfirmPay refNo={ref} title={program.title} holder={mine ? `${fd.surname ?? ''} ${fd.first_name ?? ''}`.trim() : `${mask(fd.first_name)} ${mask(fd.surname)}`.trim()}
    price={c ? { base: c.baseKobo / 100, fee: c.feeKobo / 100, total: c.totalKobo / 100 } : null} isNew={sp.new === '1' && mine} />;
}
