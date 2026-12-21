import Link from 'next/link';
import { CATEGORY_LABELS, CATEGORY_ORDER, formatNaira } from '@unigate/shared';
import { getCatalog, getPublicConfig } from '@/lib/config';
import { Countdown } from '@/components/Countdown';
import { createPublicClient } from '@/lib/supabase/admin';

const stroke = { fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;
const ICONS: Record<string, React.ReactNode> = {
  start: <svg viewBox="0 0 24 24" className="h-10 w-10" aria-hidden {...stroke}><path d="M14 4.1A9 9 0 1 0 19.9 10" /><path d="M13 8.2A4.5 4.5 0 1 0 15.8 11" /><path d="m13 13 3.5 8 1.8-3.4L22 15.8z" /></svg>,
  resume: <svg viewBox="0 0 24 24" className="h-10 w-10" aria-hidden {...stroke}><path d="M3 12a9 9 0 0 1 15.5-6.2L21 8" /><path d="M21 3v5h-5" /><path d="M21 12a9 9 0 0 1-15.5 6.2L3 16" /><path d="M3 21v-5h5" /></svg>,
  pay: <svg viewBox="0 0 24 24" className="h-10 w-10" aria-hidden {...stroke}><rect x="2.5" y="5" width="19" height="14" rx="2.5" /><path d="M2.5 10h19" /></svg>,
  req: <svg viewBox="0 0 24 24" className="h-10 w-10" aria-hidden {...stroke}><path d="M3 7h6M3 17h6" /><path d="m13 7 2 2 5-5M13 17l2 2 5-5" /></svg>,
  records: <svg viewBox="0 0 24 24" className="h-10 w-10" aria-hidden {...stroke}><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" /><path d="M14 3v5h5M9 13h6M9 17h6" /></svg>,
};

const ACTIONS = [
  { href: '/programs', icon: 'start', title: 'Start new application', text: 'Start a new application for any of our programmes.' },
  { href: '/dashboard', icon: 'resume', title: 'Continue application', text: 'Continue an existing application.' },
  { href: '/dashboard', icon: 'pay', title: 'Pay application fees', text: 'Make payments for your applications to complete the process.' },
  { href: '/programs', icon: 'req', title: 'View requirements', text: 'Find out what you need to get into a programme of your choice.' },
  { href: '/records', icon: 'records', title: 'Records', text: 'Request transcripts, certificates and other academic records.' },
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
      <section aria-labelledby="qa" className="overflow-hidden rounded-card bg-primary"
        style={{ backgroundImage: settings.hero_banner_url ? `linear-gradient(rgba(30,6,4,.55),rgba(30,6,4,.7)), url(${settings.hero_banner_url})` : 'linear-gradient(160deg,#7a1d14,#3d0d09)', backgroundSize: 'cover', backgroundPosition: 'center' }}>
        <div className="px-4 py-8 sm:px-10 sm:py-12">
          <h1 id="qa" className="max-w-2xl font-heading text-[28px] font-bold leading-[1.15] text-white sm:text-[40px]">{settings.hero_title}</h1>
          <p className="mt-2 max-w-xl text-white opacity-90">{settings.hero_subtitle}</p>
          <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {ACTIONS.map((a) => (
              <Link key={a.title} href={a.href}
                className="group flex min-h-[200px] flex-col rounded-[20px] bg-white p-5 text-black shadow transition-colors hover:bg-primary hover:text-white focus-visible:bg-primary focus-visible:text-white active:bg-primary active:text-white">
                <span className="text-accent transition-colors group-hover:text-[#f7b5f0] group-focus-visible:text-[#f7b5f0] group-active:text-[#f7b5f0]">{ICONS[a.icon]}</span>
                <span className="mt-5 font-heading text-[26px] font-bold leading-tight">{a.title}</span>
                <span className="mt-3 text-[18px] leading-snug">{a.text}</span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {session && <Countdown closesAt={session.closes_at} label={session.label} />}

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
