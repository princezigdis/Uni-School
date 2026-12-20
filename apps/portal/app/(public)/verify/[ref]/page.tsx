import type { Metadata } from 'next';
import Link from 'next/link';
import { APPLICATION_STATUS_LABEL, RECORD_STATUS_LABEL, formatKobo } from '@unigate/shared';
import { Alert, PageTitle, StatusBadge } from '@unigate/ui';
import { lookupPublic } from '@/lib/lookup';

export const metadata: Metadata = { title: 'Verification result', robots: { index: false } };

export default async function VerifyPage({ params }: { params: Promise<{ ref: string }> }) {
  const { ref } = await params;
  const rec = await lookupPublic(decodeURIComponent(ref));
  return (
    <div className="mx-auto max-w-xl">
      <PageTitle title="Verification result" />
      {!rec ? (
        <Alert tone="danger"><strong>Not verified.</strong> No record matches this reference. Check for typing errors, or treat the document as unverified.</Alert>
      ) : (
        <div className="card space-y-3">
          <Alert tone="success"><strong>Verified.</strong> This record exists in our system.</Alert>
          <dl className="grid grid-cols-2 gap-3 text-sm">
            <div><dt className="text-xs text-muted">Reference</dt><dd className="ref font-semibold">{rec.ref}</dd></div>
            <div><dt className="text-xs text-muted">Type</dt><dd className="font-medium capitalize">{rec.kind}</dd></div>
            <div><dt className="text-xs text-muted">Description</dt><dd className="font-medium capitalize">{rec.title.toLowerCase()}</dd></div>
            <div><dt className="text-xs text-muted">Status</dt><dd><StatusBadge status={rec.status} label={rec.kind === 'application' ? APPLICATION_STATUS_LABEL[rec.status] : rec.kind === 'record' ? RECORD_STATUS_LABEL[rec.status] : rec.status} /></dd></div>
            {rec.holder && <div><dt className="text-xs text-muted">Holder</dt><dd className="font-medium">{rec.holder}</dd></div>}
            <div><dt className="text-xs text-muted">Payment</dt><dd className="font-medium">{rec.paid ? 'Paid' : 'Not paid'}{rec.amount_kobo ? ` · ${formatKobo(rec.amount_kobo)}` : ''}</dd></div>
            <div><dt className="text-xs text-muted">Date</dt><dd className="font-medium">{new Date(rec.date).toLocaleDateString('en-NG', { dateStyle: 'medium' })}</dd></div>
          </dl>
        </div>
      )}
      <p className="mt-4 text-center text-sm"><Link href="/verify" className="text-primary underline">Verify another</Link></p>
    </div>
  );
}
