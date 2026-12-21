import Link from 'next/link';
import type { SiteSettings } from '@unigate/shared';

export function Header({ settings }: { settings: SiteSettings }) {
  return (
    <header className="sticky top-0 z-30 bg-primary text-white shadow print:hidden">
      <div className="mx-auto flex max-w-6xl items-center px-4 py-3">
        <Link href="/" className="flex min-w-0 items-center gap-2 pl-0 font-heading text-[17px] font-bold sm:text-[20px]">
          {settings.logo_light_url
            // eslint-disable-next-line @next/next/no-img-element
            ? <img src={settings.logo_light_url} alt={settings.short_name} className="h-9 w-auto rounded-md bg-white px-1.5 py-0.5" />
            : <span className="truncate">{settings.short_name}</span>}
        </Link>
      </div>
    </header>
  );
}
