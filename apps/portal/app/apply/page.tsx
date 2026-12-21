import type { Metadata } from 'next';
import { getCatalog } from '@/lib/config';
import { StartApplication } from '@/components/StartApplication';

export const metadata: Metadata = { title: 'Start application' };

export default async function StartPage({ searchParams }: { searchParams: Promise<{ program?: string }> }) {
  const [{ programs }, sp] = await Promise.all([getCatalog(), searchParams]);
  const list = programs.filter((p) => p.is_active).map((p) => ({ slug: p.slug, title: p.title, category: p.category, fee: p.fee?.amount_naira ?? null }));
  return <StartApplication programs={list} initialSlug={list.some((p) => p.slug === sp.program) ? sp.program : undefined} />;
}
