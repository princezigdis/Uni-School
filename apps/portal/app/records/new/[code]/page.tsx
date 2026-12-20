import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { RECORD_SERVICES, feeCodeForService } from '@unigate/shared';
import { PageTitle } from '@unigate/ui';
import { requireUser } from '@/lib/auth';
import { getCatalog } from '@/lib/config';
import { RecordForm } from '@/components/RecordForm';

export const metadata: Metadata = { title: 'Request records' };

export default async function NewRecord({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  await requireUser(`/records/new/${code}`);
  const service = RECORD_SERVICES.find((s) => s.code === code);
  if (!service) notFound();
  const { fees } = await getCatalog();
  const unit = Number(fees.find((f) => f.code === feeCodeForService(service, service.delivery[0].value))?.amount_naira ?? 0);
  return (<div className="mx-auto max-w-2xl"><PageTitle title={service.name} subtitle={service.description} /><RecordForm service={service} unit={unit} perUnit={!!service.perUnit} /></div>);
}
