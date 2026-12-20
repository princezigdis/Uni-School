import Link from 'next/link';
import type { Banner } from '@/lib/config';

const TONE = { info: 'bg-accent-soft text-primary', warning: 'bg-warning-soft text-warning', success: 'bg-success-soft text-success', danger: 'bg-danger-soft text-danger' } as const;

export function BannerBar({ banners }: { banners: Banner[] }) {
  if (!banners.length) return null;
  return (
    <div className="print:hidden">
      {banners.map((b) => (
        <div key={b.id} className={`${TONE[b.style]} px-4 py-2 text-center text-sm`}>
          <strong>{b.title}.</strong> {b.message}{' '}
          {b.cta_label && b.cta_url && (
            /^https?:\/\//.test(b.cta_url)
              ? <a href={b.cta_url} className="font-semibold underline" rel="noopener noreferrer">{b.cta_label}</a>
              : <Link href={b.cta_url} className="font-semibold underline">{b.cta_label}</Link>
          )}
        </div>
      ))}
    </div>
  );
}
