import Link from 'next/link';
import type { SiteSettings } from '@unigate/shared';
import { getGrants } from '@/lib/session';

export async function Header({ settings }: { settings: SiteSettings }) {
  const loggedIn = (await getGrants()).length > 0;
  const links = [
    { href: '/programs', label: 'Programmes' }, { href: '/records', label: 'Records' },
    { href: '/track', label: 'Track' }, { href: '/faq', label: 'FAQ' },
  ];
  return (
    <header className="sticky top-0 z-30 bg-primary text-white shadow print:hidden">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3">
        <Link href="/" className="flex min-w-0 items-center gap-2 pl-0 font-heading text-[17px] font-bold sm:text-[20px]">
          {settings.logo_light_url
            // eslint-disable-next-line @next/next/no-img-element
            ? <img src={settings.logo_light_url} alt="" className="h-8 w-auto" />
            : null}
          <span className="truncate">{settings.short_name}</span>
        </Link>
        <nav aria-label="Main" className="hidden items-center gap-5 text-sm md:flex">
          {links.map((l) => <Link key={l.href} href={l.href} className="opacity-90 hover:opacity-100">{l.label}</Link>)}
        </nav>
        <div className="flex items-center gap-2">
          {loggedIn
            ? <Link href="/dashboard" className="rounded-ctl bg-white/15 px-3 py-2 text-sm font-semibold hover:bg-white/25">My applications</Link>
            : <Link href="/continue" className="rounded-ctl bg-white px-3 py-2 text-sm font-semibold text-primary">Continue application</Link>}
        </div>
      </div>
      <nav aria-label="Mobile" className="flex gap-4 overflow-x-auto border-t border-white/10 px-4 py-2 text-xs md:hidden">
        {links.map((l) => <Link key={l.href} href={l.href} className="whitespace-nowrap opacity-90">{l.label}</Link>)}
      </nav>
    </header>
  );
}
