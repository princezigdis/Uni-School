import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { computeCharge, nairaToKobo, type FormSchema } from '@unigate/shared';
import { Alert, PageTitle } from '@unigate/ui';
import { requireUser } from '@/lib/auth';
import { getCatalog, getPublicConfig, programIsOpen } from '@/lib/config';
import { createClient } from '@/lib/supabase/server';
import { createPublicClient } from '@/lib/supabase/admin';
import { ApplyStepper } from '@/components/ApplyStepper';

export const metadata: Metadata = { title: 'Apply' };

export default async function ApplyPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const user = await requireUser(`/apply/${slug}`);
  const { programs } = await getCatalog();
  const program = programs.find((p) => p.slug === slug && p.is_active);
  if (!program) notFound();

  const sb = await createClient();
  const { data: existing } = await sb.from('applications').select('ref_number,form_data,updated_at,status,payment_status,edit_unlocked')
    .eq('program_id', program.id).neq('status', 'rejected').order('created_at', { ascending: false }).limit(1).maybeSingle();

  if (existing && existing.payment_status === 'paid' && !existing.edit_unlocked) {
    return (
      <div className="mx-auto max-w-xl"><PageTitle title={program.title} />
        <div className="card space-y-3"><Alert tone="success">You have already applied for this programme ({existing.ref_number}).</Alert>
          <Link href={`/dashboard/application/${existing.ref_number}`} className="btn-primary">View my application</Link></div></div>
    );
  }
  const { session } = await getPublicConfig();
  const open = programIsOpen(program, session?.closes_at);
  if (!open.open && !existing?.edit_unlocked) {
    return (<div className="mx-auto max-w-xl"><PageTitle title={program.title} /><Alert tone="warning">{open.reason}</Alert><Link href="/programs" className="btn-outline mt-4">Browse other programmes</Link></div>);
  }

  const { data: schemaRow } = await createPublicClient().from('form_schemas').select('steps_json').eq('program_category', program.category).maybeSingle();
  const steps = (schemaRow?.steps_json as FormSchema | undefined)?.steps ?? [];
  if (!steps.length) return <Alert tone="danger">The application form for this programme is not configured yet. Please contact support.</Alert>;

  const c = program.fee ? computeCharge(nairaToKobo(program.fee.amount_naira), program.fee.pass_gateway_fee) : null;
  return (
    <ApplyStepper
      slug={slug} programTitle={program.title} studyModes={program.study_modes} steps={steps}
      email={user.email ?? ''} defaultPhone={(user.user_metadata?.phone as string) ?? ''}
      price={c ? { base: c.baseKobo / 100, fee: c.feeKobo / 100, total: c.totalKobo / 100 } : null}
      app={existing ? { ref: existing.ref_number, form_data: existing.form_data ?? {}, updated_at: existing.updated_at, paid: existing.payment_status === 'paid', edit_mode: existing.payment_status === 'paid' && existing.edit_unlocked } : null}
    />
  );
}
