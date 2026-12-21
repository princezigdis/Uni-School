import type { Metadata } from 'next';
import { ContinueForm } from '@/components/ContinueForm';
export const metadata: Metadata = { title: 'Continue application' };
export default function ContinuePage() { return <ContinueForm />; }
