import type { Metadata } from 'next';
import Link from 'next/link';
import { RECORD_SERVICES, formatNaira, feeCodeForService } from '@unigate/shared';
import { PageTitle } from '@unigate/ui';
import { getCatalog } from '@/lib/config';

export const metadata: Metadata = { title: 'Transcripts & records' };

export default async function RecordsIndex() {
  const { fees } = await getCatalog();
  return (
    <>
      <PageTitle title="Transcripts & academic records" subtitle="Request, pay and track official documents online." />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {RECORD_SERVICES.map((s) => {
          const codes = typeof s.fee === 'string' ? [s.fee] : Object.values(s.fee);
          const prices = codes.map((c) => fees.find((f) => f.code === c)?.amount_naira).filter((x): x is number => x !== undefined);
          const unavailable = prices.length === 0;
          return (
            <div key={s.code} className="card flex flex-col !p-4">
              <h2 className="font-heading font-semibold text-primary">{s.name}</h2>
              <p className="mt-1 flex-1 text-sm text-muted">{s.description}</p>
              <div className="mt-3 flex items-center justify-between">
                <p className="font-semibold">{unavailable ? 'Unavailable' : `${formatNaira(Math.min(...prices))}${s.perUnit ? ' each' : ''}`}</p>
                {!unavailable && <Link href={`/records/new/${s.code}`} className="btn-primary btn-sm">Request</Link>}
              </div>
            </div>
          );
        })}
      </div>
      <p className="mt-6 text-sm text-muted">Already requested? <Link href="/continue" className="font-semibold text-primary underline">Continue with your reference number</Link> or <Link href="/track" className="font-semibold text-primary underline">track a request</Link>.</p>
    </>
  );
}
