import type { Metadata } from 'next';
import Link from 'next/link';
import { PageTitle } from '@unigate/ui';

export const metadata: Metadata = { title: 'Programmes & eligibility' };

export default function ProgramsPage() {
  return (
    <>
      <PageTitle title="Programmes & eligibility" subtitle="Choose your application type to see the programmes and fees." />
      <div className="card space-y-3 text-[14px]">
        <p>Select your application type on the start page to see the programmes available for it, with the application fee.</p>
        <Link href="/apply" className="btn-primary">Start new application</Link>
      </div>
    </>
  );
}
