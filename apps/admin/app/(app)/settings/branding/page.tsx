import type { Metadata } from 'next';
import { can } from '@unigate/shared';
import { PageTitle } from '@unigate/ui';
import { requireArea } from '@/lib/session';
import { createAdminClient } from '@/lib/supabase/admin';
import { Flash } from '@/components/Flash';
import { saveBranding } from '../actions';

export const metadata: Metadata = { title: 'Branding' };

function Img({ name, label, url }: { name: string; label: string; url: string | null }) {
  return (<div className="rounded-card border border-line p-3"><p className="label">{label}</p>
    {/* eslint-disable-next-line @next/next/no-img-element */}
    {url ? <img src={url} alt="" className="mb-2 h-16 w-auto max-w-full rounded bg-canvas object-contain p-1" /> : <p className="mb-2 text-xs text-muted">Not set</p>}
    <input type="file" name={name} accept="image/png,image/jpeg,image/webp,image/svg+xml,image/x-icon" className="input !p-2 text-xs" />
    {url && <label className="mt-1 flex items-center gap-2 text-xs"><input type="checkbox" name={`remove_${name}`} /> Remove</label>}</div>);
}

export default async function Branding({ searchParams }: { searchParams: Promise<{ msg?: string; err?: string }> }) {
  const staff = await requireArea('branding');
  const sp = await searchParams;
  const { data: s } = await createAdminClient().from('site_settings').select('*').limit(1).maybeSingle();
  if (!s) return <p>Settings missing.</p>;
  const write = can(staff.role, 'branding', 'write');
  const t = (k: string, label: string, v: string | null, extra: React.InputHTMLAttributes<HTMLInputElement> = {}) => (<div><label className="label" htmlFor={k}>{label}</label><input id={k} name={k} defaultValue={v ?? ''} className="input" {...extra} /></div>);
  return (
    <>
      <PageTitle title="Site branding" subtitle="Logo, colours, fonts and contact details. No code or redeploy needed." />
      <Flash msg={sp.msg} err={sp.err} />
      <form action={saveBranding} className="space-y-5">
        <fieldset disabled={!write} className="space-y-5">
          <section className="card space-y-3"><h2 className="font-heading text-lg font-semibold">Identity</h2>
            <div className="grid gap-3 sm:grid-cols-2">{t('site_name', 'Site name', s.site_name)}{t('short_name', 'Short name', s.short_name)}{t('tagline', 'Tagline', s.tagline)}{t('footer_text', 'Footer text', s.footer_text)}{t('hero_title', 'Hero headline', s.hero_title)}{t('hero_subtitle', 'Hero sub-headline', s.hero_subtitle)}</div></section>
          <section className="card space-y-3"><h2 className="font-heading text-lg font-semibold">Images</h2>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4"><Img name="logo_light" label="Logo (on dark header)" url={s.logo_light_url} /><Img name="logo_dark" label="Logo (on light, e.g. slips)" url={s.logo_dark_url} /><Img name="favicon" label="Favicon" url={s.favicon_url} /><Img name="hero_banner" label="Hero banner" url={s.hero_banner_url} /></div></section>
          <section className="card space-y-3"><h2 className="font-heading text-lg font-semibold">Colours &amp; fonts</h2>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div><label className="label" htmlFor="pc">Primary colour</label><input id="pc" type="color" name="primary_color" defaultValue={s.primary_color ?? '#0F2A4A'} className="h-11 w-full rounded-ctl border border-line" /></div>
              <div><label className="label" htmlFor="ac">Accent colour</label><input id="ac" type="color" name="accent_color" defaultValue={s.accent_color ?? '#0D9488'} className="h-11 w-full rounded-ctl border border-line" /></div>
              {t('font_heading', 'Heading font (Google Fonts name)', s.font_heading)}{t('font_body', 'Body font (Google Fonts name)', s.font_body)}</div></section>
          <section className="card space-y-3"><h2 className="font-heading text-lg font-semibold">Support &amp; social</h2>
            <div className="grid gap-3 sm:grid-cols-3">{t('support_email', 'Support email', s.support_email, { type: 'email' })}{t('support_phone', 'Support phone', s.support_phone)}{t('whatsapp_number', 'WhatsApp number (with country code)', s.whatsapp_number)}</div>
            <div className="grid gap-3 sm:grid-cols-3">{['facebook', 'x', 'instagram', 'youtube', 'linkedin'].map((k) => t(`social_${k}`, `${k[0].toUpperCase()}${k.slice(1)} URL`, (s.social_links as any)?.[k] ?? ''))}</div></section>
          <section className="card space-y-3"><h2 className="font-heading text-lg font-semibold">Maintenance mode</h2>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="maintenance_mode" defaultChecked={!!s.maintenance_mode} /> Show a maintenance page to the public</label>
            {t('maintenance_message', 'Message', s.maintenance_message)}</section>
          {write && <button className="btn-primary">Save branding</button>}
        </fieldset>
      </form>
    </>
  );
}
