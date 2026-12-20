import type { Metadata } from 'next';
import { PageTitle } from '@unigate/ui';
import { TrackForm } from '@/components/TrackForm';
export const metadata: Metadata = { title: 'Track status' };
export default function TrackPage() {
  return (<><PageTitle title="Track status" subtitle="Follow an application, a records request or a courier parcel." /><TrackForm /></>);
}
