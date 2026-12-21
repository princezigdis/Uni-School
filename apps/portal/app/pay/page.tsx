import type { Metadata } from 'next';
import { PayRefForm } from '@/components/PayRefForm';
export const metadata: Metadata = { title: 'Pay application fee' };
export default function PayPage() { return <PayRefForm />; }
