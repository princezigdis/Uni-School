import type { Metadata } from 'next';
import { getCatalog, getPublicConfig } from '@/lib/config';
import { ProgramBrowser } from '@/components/ProgramBrowser';
import { PageTitle } from '@unigate/ui';

export const metadata: Metadata = { title: 'Programmes & eligibility' };

export default async function ProgramsPage({ searchParams }: { searchParams: Promise<{ category?: string }> }) {
  const [{ programs }, { session }, sp] = await Promise.all([getCatalog(), getPublicConfig(), searchParams]);
  return (
    <>
      <PageTitle title="Programmes & eligibility" subtitle="See the exact requirements and check if you qualify before you pay anything." />
      <ProgramBrowser programs={programs.filter((p) => p.is_active)} sessionClose={session?.closes_at ?? null} initialCategory={sp.category} />
    </>
  );
}
