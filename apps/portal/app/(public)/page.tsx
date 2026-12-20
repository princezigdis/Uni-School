import Link from 'next/link';
import { CATEGORY_LABELS, CATEGORY_ORDER, formatNaira } from '@unigate/shared';
import { getCatalog, getPublicConfig } from '@/lib/config';
import { Countdown } from '@/components/Countdown';
import { createPublicClient } from '@/lib/supabase/admin';

const ACTIONS = [
  { href: '/programs', title: 'Start new application', text: 'Pick a programme and apply.' },
  { href: '/dashboard', title: 'Continue saved application', text: 'Resume where you stopped.' },
  { href: '/programs', title: 'Programme query', text: 'Requirements and eligibility check.' },
  { href: '/records', title: 'Transcripts & certificates', text: 'Request records online.' },
  { href: '/track', title: 'Track status', text: 'Applications, records and courier.' },
  { href: '/verify', title: 'Verify a receipt', text: 'Confirm a photocard or receipt.' },
];

export default async function Home() {
  const [{ settings, session }, { programs }] = await Promise.all([getPublicConfig(), getCatalog()]);
  const { data: faqs } = await createPublicClient().from('faqs').select('id,question,answer').order('sort_order').limit(4);
  const counts = new Map<string, { n: number; from: number }>();
  for (const p of programs.filter((x) => x.is_active)) {
    const cur = counts.get(p.category) ?? { n: 0, from: Infinity };
    counts.set(p.category, { n: cur.n + 1, from: Math.min(cur.from, p.fee?.amount_naira ?? Infinity) });
  }
  return (
    <div className="space-y-10">
      <section className="overflow-hidden rounded-card bg-primary text-white"
        style={settings.hero_banner_url ? { backgroundImage: `linear-gradient(rgba(15,42,74,.82),rgba(15,42,74,.82)), url(${settings.hero_banner_url})`, backgroundSize: 'cover', backgroundPosition: 'center' } : undefined}>
        <div className="px-5 py-10 sm:px-10 sm:py-16">
          <h1 className="max-w-2xl font-heading text-[28px] font-bold leading-[1.15] sm:text-[44px]">{settings.hero_title}</h1>
          <p className="mt-3 max-w-xl opacity-90">{settings.hero_subtitle}</p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link href="/programs" className="btn bg-white text-primary hover:bg-canvas">Start new application</Link>
            <Link href="/programs" className="btn border border-white/40 text-white hover:bg-white/10">Check programme eligibility</Link>
          </div>
        </div>
      </section>

      {session && <Countdown closesAt={session.closes_at} label={session.label} />}

      <section aria-labelledby="qa"><h2 id="qa" className="sr-only">Quick actions</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {ACTIONS.map((a) => (
            <Link key={a.title} href={a.href} className="card transition hover:border-accent hover:shadow-md">
              <p className="font-heading font-semibold text-primary">{a.title}</p>
              <p className="mt-1 text-sm text-muted">{a.text}</p>
            </Link>
          ))}
        </div>
      </section>

      <section>
        <h2 className="mb-3 font-heading text-[18px] font-semibold sm:text-[22px]">Browse by category</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {CATEGORY_ORDER.filter((c) => counts.has(c)).map((c) => (
            <Link key={c} href={`/programs?category=${c}`} className="card flex items-center justify-between !p-4 hover:border-accent">
              <span><span className="block font-medium">{CATEGORY_LABELS[c]}</span><span className="text-xs text-muted">{counts.get(c)!.n} programme{counts.get(c)!.n === 1 ? '' : 's'}</span></span>
              {Number.isFinite(counts.get(c)!.from) && <span className="text-sm font-semibold text-accent">from {formatNaira(counts.get(c)!.from)}</span>}
            </Link>
          ))}
        </div>
      </section>

      {!!faqs?.length && (
        <section>
          <div className="mb-3 flex items-center justify-between"><h2 className="font-heading text-[18px] font-semibold sm:text-[22px]">Common questions</h2><Link href="/faq" className="text-sm font-semibold text-primary underline">See all</Link></div>
          <div className="space-y-2">
            {faqs.map((f) => (
              <details key={f.id} className="card !p-0"><summary className="min-h-[44px] cursor-pointer px-4 py-3 font-medium">{f.question}</summary><p className="px-4 pb-4 text-sm text-muted">{f.answer}</p></details>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
