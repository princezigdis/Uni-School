import type { Metadata, Viewport } from 'next';
import './globals.css';
import '@unigate/ui/styles.css';
import { BrandTheme } from '@unigate/ui';
import { getPublicConfig } from '@/lib/config';
import { Header } from '@/components/Header';
import { Footer } from '@/components/Footer';
import { MaintenancePage } from '@/components/MaintenancePage';

export async function generateMetadata(): Promise<Metadata> {
  const { settings } = await getPublicConfig();
  return {
    title: { default: settings.site_name, template: `%s | ${settings.short_name}` },
    description: settings.tagline ?? undefined,
    icons: settings.favicon_url ? { icon: settings.favicon_url } : undefined,
  };
}
export const viewport: Viewport = { width: 'device-width', initialScale: 1 };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const { settings } = await getPublicConfig();
  return (
    <html lang="en">
      <head><BrandTheme settings={settings} /></head>
      <body>
        {settings.maintenance_mode ? (
          <MaintenancePage name={settings.site_name} message={settings.maintenance_message} logo={settings.logo_light_url} whatsapp={settings.whatsapp_number} />
        ) : (
          <>
            <div aria-hidden className="fixed inset-0 -z-10 print:hidden"
              style={{ backgroundImage: settings.hero_banner_url ? `linear-gradient(rgba(60,10,6,.5),rgba(60,10,6,.3)), url(${settings.hero_banner_url})` : 'linear-gradient(160deg,#7a1d14,#3d0d09)', backgroundSize: 'cover', backgroundPosition: 'center' }} />
            <Header settings={settings} />
            <main className="photo-main mx-auto max-w-6xl px-4 py-6 sm:py-8">{children}</main>
            <Footer settings={settings} />
          </>
        )}
      </body>
    </html>
  );
}
