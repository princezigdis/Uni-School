import type { Metadata } from 'next';
import './globals.css';
import '@unigate/ui/styles.css';
import { BrandTheme } from '@unigate/ui';
import { createAdminClient } from '@/lib/supabase/admin';

export const metadata: Metadata = { title: { default: 'Admin Command Center', template: '%s | Admin' }, robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  let settings = null;
  try { settings = (await createAdminClient().from('site_settings').select('primary_color,accent_color,font_heading,font_body').limit(1).maybeSingle()).data; } catch { /* env missing at build */ }
  return (<html lang="en"><head><BrandTheme settings={settings} /></head><body>{children}</body></html>);
}
