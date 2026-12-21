import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { computeCharge, nairaToKobo, type FormSchema } from '@unigate/shared';
import { Alert, PageTitle } from '@unigate/ui';
import { getGrants } from '@/lib/session';
import { getCatalog, getPublicConfig, programIsOpen } from '@/lib/config';
import { createAdminClient, createPublicClient } from '@/lib/supabase/admin';
import { ApplyStepper } from '@/components/ApplyStepper';
import { PayFirst } from '@/components/PayFirst';

export const metadata: Metadata = { title: 'Application form' };

export default async function ApplyPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { programs } = await getCatalog();
  const program = programs.find((p) => p.slug === slug && p.is_active);
  if (!program) notFound();

  const ids = (await getGrants()).filter((g) => g.k === 'a').map((g) => g.id);
  if (!ids.length) redirect(`/continue`);
  const { data: existing } = await createAdminClient().from('applications').select('ref_number,contact_email,form_data,updated_at,status,payment_status,edit_unlocked')
    .eq('program_id', program.id).in('id', ids).neq('status', 'rejected').order('created_at', { ascending: false }).limit(1).maybeSingle();
  if (!existing) redirect(`/apply?program=${slug}`);

  if (existing.payment_status === 'paid' && existing.status !== 'form_pending' && !existing.edit_unlocked) {
    return (
      <div className="mx-auto max-w-xl"><PageTitle title={program.title} />
        <div className="card space-y-3"><Alert tone="success">Your application ({existing.ref_number}) has been submitted.</Alert>
          <Link href={`/dashboard/application/${existing.ref_number}`} className="btn-primary">View my application</Link></div></div>
    );
  }
  const { session } = await getPublicConfig();
  const open = programIsOpen(program, session?.closes_at);
  if (existing.payment_status !== 'paid') {
    if (!open.open) return (<div className="mx-auto max-w-xl"><PageTitle title={program.title} /><Alert tone="warning">{open.reason}</Alert></div>);
    const c = program.fee ? computeCharge(nairaToKobo(program.fee.amount_naira), program.fee.pass_gateway_fee) : null;
    return <PayFirst programTitle={program.title} ref0={existing.ref_number} email={existing.contact_email ?? ''}
      price={c ? { base: c.baseKobo / 100, fee: c.feeKobo / 100, total: c.totalKobo / 100 } : null} />;
  }

  const { data: schemaRow } = await createPublicClient().from('form_schemas').select('steps_json').eq('program_category', program.category).maybeSingle();
  const steps = (schemaRow?.steps_json as FormSchema | undefined)?.steps ?? [];
  if (!steps.length) return <Alert tone="danger">The application form for this programme is not configured yet. Please contact support.</Alert>;

  const fd = (existing.form_data ?? {}) as Record<string, any>;
  return (
    <ApplyStepper
      slug={slug} programTitle={program.title} studyModes={program.study_modes} steps={steps}
      email={existing.contact_email ?? ''} defaultPhone={fd.phone ?? ''}
      price={null}
      app={{ ref: existing.ref_number, form_data: fd, updated_at: existing.updated_at, paid: true, edit_mode: existing.edit_unlocked }}
    />
  );
}
