import type { Metadata } from 'next';
import Link from 'next/link';
import { CATEGORY_LABELS, CATEGORY_ORDER, can } from '@unigate/shared';
import { PageTitle } from '@unigate/ui';
import { requireArea } from '@/lib/session';
import { createAdminClient } from '@/lib/supabase/admin';
import { Flash } from '@/components/Flash';
import { FormBuilder } from '@/components/FormBuilder';
import { saveFormSchema } from '../actions';

export const metadata: Metadata = { title: 'Form builder' };

export default async function Forms({ searchParams }: { searchParams: Promise<{ category?: string; msg?: string; err?: string }> }) {
  const staff = await requireArea('forms');
  const sp = await searchParams;
  const category = (CATEGORY_ORDER as string[]).includes(sp.category ?? '') ? sp.category! : CATEGORY_ORDER[0];
  const { data } = await createAdminClient().from('form_schemas').select('steps_json,version').eq('program_category', category).maybeSingle();
  const write = can(staff.role, 'forms', 'write');
  return (
    <>
      <PageTitle title="Dynamic form builder" subtitle="Change what applicants are asked for each programme category. Step 1 (programme) and the payment step are fixed." />
      <Flash msg={sp.msg} err={sp.err} />
      <nav className="mb-4 flex flex-wrap gap-2" aria-label="Category">{CATEGORY_ORDER.map((c) => (<Link key={c} href={`/settings/forms?category=${c}`} className={c === category ? 'btn-primary btn-sm' : 'btn-outline btn-sm'}>{CATEGORY_LABELS[c]}</Link>))}</nav>
      <p className="mb-3 text-sm text-muted">Version {data?.version ?? 0}. Applications already submitted keep their answers; saving bumps the version for new applicants.</p>
      {write ? <FormBuilder key={category} category={category} initial={(data?.steps_json as any) ?? { steps: [] }} action={saveFormSchema} />
        : <pre className="card max-h-[60vh] overflow-auto text-xs">{JSON.stringify(data?.steps_json, null, 2)}</pre>}
    </>
  );
}
