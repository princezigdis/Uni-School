import type { Metadata } from 'next';
import { Alert, PageTitle } from '@unigate/ui';
import { createAdminClient } from '@/lib/supabase/admin';
import { RefereeForm } from '@/components/RefereeForm';
export const metadata: Metadata = { title: 'Academic reference', robots: { index: false } };

export default async function RefereePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const { data: r } = await createAdminClient().from('referee_requests').select('referee_name,submitted_at').eq('token', token).maybeSingle();
  return (
    <div className="mx-auto max-w-xl">
      <PageTitle title="Academic reference" subtitle="Your honest assessment helps the admissions committee." />
      {!r ? <Alert tone="danger">This reference link is not valid.</Alert>
        : r.submitted_at ? <Alert tone="success">Thank you {r.referee_name}. Your reference has already been received.</Alert>
        : <RefereeForm token={token} />}
    </div>
  );
}
