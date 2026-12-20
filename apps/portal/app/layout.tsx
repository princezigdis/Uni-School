import type { Metadata, Viewport } from 'next';
import './globals.css';
import '@unigate/ui/styles.css';
import { BrandTheme } from '@unigate/ui';
import { getPublicConfig } from '@/lib/config';
import { Header } from '@/components/Header';
import { Footer } from '@/components/Footer';
import { BannerBar } from '@/components/BannerBar';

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
  const { settings, banners } = await getPublicConfig();
  return (
    <html lang="en">
      <head><BrandTheme settings={settings} /></head>
      <body>
        {settings.maintenance_mode ? (
          <main className="mx-auto flex min-h-screen max-w-lg flex-col items-center justify-center px-6 text-center">
            <h1 className="font-heading text-2xl font-bold text-primary">{settings.site_name}</h1>
            <p className="mt-3 text-muted">{settings.maintenance_message}</p>
          </main>
        ) : (
          <>
            <Header settings={settings} />
            <BannerBar banners={banners} />
            <main className="mx-auto max-w-6xl px-4 py-6 sm:py-8">{children}</main>
            <Footer settings={settings} />
          </>
        )}
      </body>
    </html>
  );
}
