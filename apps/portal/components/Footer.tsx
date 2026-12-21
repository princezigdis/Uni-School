import Link from 'next/link';
import type { SiteSettings } from '@unigate/shared';

export function Footer({ settings }: { settings: SiteSettings }) {
  const wa = settings.whatsapp_number?.replace(/[^\d]/g, '');
  return (
    <footer className="photo-main mt-12 border-t border-white/30 print:hidden">
      <div className="mx-auto grid max-w-6xl gap-6 px-4 py-8 text-sm sm:grid-cols-3">
        <div>
          <p className="font-heading font-bold text-primary">{settings.site_name}</p>
          <p className="mt-1 text-muted">{settings.tagline}</p>
        </div>
        <div className="space-y-1">
          <p className="font-semibold">Support</p>
          {settings.support_email && <p><a className="text-primary underline" href={`mailto:${settings.support_email}`}>{settings.support_email}</a></p>}
          {settings.support_phone && <p><a className="text-primary underline" href={`tel:${settings.support_phone}`}>{settings.support_phone}</a></p>}
          {wa && <p><a className="text-primary underline" href={`https://wa.me/${wa}`} rel="noopener noreferrer" target="_blank">WhatsApp</a></p>}
          {!settings.support_email && !settings.support_phone && !wa && <p className="text-muted">Contact details coming soon.</p>}
        </div>
        <div className="space-y-1">
          <p className="font-semibold">Quick links</p>
          <p><Link href="/track" className="text-primary underline">Track status</Link></p>
          <p><Link href="/verify" className="text-primary underline">Verify a receipt</Link></p>
          <p><Link href="/faq" className="text-primary underline">FAQ</Link></p>
        </div>
      </div>
      <p className="border-t border-white/30 py-3 text-center text-xs text-muted">© {new Date().getFullYear()} {settings.site_name}. {settings.footer_text}</p>
    </footer>
  );
}
