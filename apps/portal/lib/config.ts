import 'server-only';
import { unstable_cache } from 'next/cache';
import type { ProgramRow, SiteSettings } from '@unigate/shared';
import { createPublicClient } from './supabase/admin';

export const DEFAULT_SETTINGS: SiteSettings = {
  site_name: 'University Admissions Portal', short_name: 'UNIGATE', tagline: 'Simple, fast and verified applications',
  hero_title: 'Your university journey starts here', hero_subtitle: 'Check programme requirements, apply and pay securely from your phone.',
  footer_text: 'All rights reserved.', logo_light_url: null, logo_dark_url: null, favicon_url: null, hero_banner_url: null,
  primary_color: '#0F2A4A', accent_color: '#0D9488', font_heading: 'Plus Jakarta Sans', font_body: 'Inter',
  support_email: null, support_phone: null, whatsapp_number: null, social_links: {}, maintenance_mode: false, maintenance_message: null,
};

export interface Banner { id: string; title: string; message: string; cta_label: string | null; cta_url: string | null; style: 'info' | 'warning' | 'success' | 'danger' }
export interface AdmissionSession { id: string; label: string; opens_at: string | null; closes_at: string }

/** Branding, banners and the active session. Cached 60s; the admin app purges the 'site-config' tag on save. */
export const getPublicConfig = unstable_cache(async () => {
  try {
    const sb = createPublicClient();
    const [s, b, sess] = await Promise.all([
      sb.from('site_settings').select('*').limit(1).maybeSingle(),
      sb.from('banners').select('id,title,message,cta_label,cta_url,style').order('sort_order'),
      sb.from('admission_sessions').select('id,label,opens_at,closes_at').gt('closes_at', new Date().toISOString()).order('closes_at').limit(1),
    ]);
    return {
      settings: { ...DEFAULT_SETTINGS, ...(s.data ?? {}) } as SiteSettings,
      banners: (b.data ?? []) as Banner[],
      session: ((sess.data ?? [])[0] ?? null) as AdmissionSession | null,
    };
  } catch (e) {
    console.error('[config] failed to load public config', e);
    return { settings: DEFAULT_SETTINGS, banners: [] as Banner[], session: null as AdmissionSession | null };
  }
}, ['public-config'], { revalidate: 60, tags: ['site-config'] });

export interface FeeInfo { id: string; code: string; name: string; amount_naira: number; pass_gateway_fee: boolean }
export type ProgramWithFee = ProgramRow & { fee: FeeInfo | null };

export const getCatalog = unstable_cache(async () => {
  try {
    const sb = createPublicClient();
    const [p, f] = await Promise.all([
      sb.from('programs').select('*, fee:fee_items(id,code,name,amount_naira,pass_gateway_fee)').order('category').order('title'),
      sb.from('fee_items').select('id,code,name,amount_naira,pass_gateway_fee,category'),
    ]);
    return { programs: (p.data ?? []) as unknown as ProgramWithFee[], fees: (f.data ?? []) as (FeeInfo & { category: string })[] };
  } catch (e) {
    console.error('[config] failed to load catalog', e);
    return { programs: [] as ProgramWithFee[], fees: [] as (FeeInfo & { category: string })[] };
  }
}, ['catalog'], { revalidate: 60, tags: ['catalog'] });

export function portalUrl(): string {
  return (process.env.NEXT_PUBLIC_PORTAL_URL || 'http://localhost:3000').replace(/\/$/, '');
}

export function programIsOpen(p: Pick<ProgramRow, 'opens_at' | 'closes_at' | 'is_active'>, sessionClose?: string | null): { open: boolean; reason?: string } {
  const now = Date.now();
  if (!p.is_active) return { open: false, reason: 'This programme is not currently accepting applications.' };
  if (p.opens_at && Date.parse(p.opens_at) > now) return { open: false, reason: 'Applications for this programme have not opened yet.' };
  const close = p.closes_at ?? sessionClose;
  if (close && Date.parse(close) < now) return { open: false, reason: 'Applications for this programme have closed.' };
  return { open: true };
}
