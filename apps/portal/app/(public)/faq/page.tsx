import type { Metadata } from 'next';
import { createPublicClient } from '@/lib/supabase/admin';
import { PageTitle } from '@unigate/ui';

export const metadata: Metadata = { title: 'FAQ' };

export default async function FaqPage() {
  const { data } = await createPublicClient().from('faqs').select('*').order('sort_order');
  const groups = new Map<string, any[]>();
  for (const f of data ?? []) groups.set(f.category ?? 'General', [...(groups.get(f.category ?? 'General') ?? []), f]);
  return (
    <div className="mx-auto max-w-3xl">
      <PageTitle title="Frequently asked questions" subtitle="Quick answers about payments, uploads and records." />
      {[...groups].map(([cat, items]) => (
        <section key={cat} className="mb-6">
          <h2 className="mb-2 font-heading text-lg font-semibold">{cat}</h2>
          <div className="space-y-2">
            {items.map((f) => (
              <details key={f.id} className="card group !p-0">
                <summary className="flex min-h-[44px] cursor-pointer items-center justify-between gap-3 px-4 py-3 font-medium marker:content-none">{f.question}<span className="text-muted group-open:rotate-45">+</span></summary>
                <p className="px-4 pb-4 text-sm text-muted">{f.answer}</p>
              </details>
            ))}
          </div>
        </section>
      ))}
      {!data?.length && <div className="card text-center text-muted">No FAQs yet.</div>}
    </div>
  );
}
