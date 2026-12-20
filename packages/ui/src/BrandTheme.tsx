import { clampColor, safeFontName, type SiteSettings } from '@unigate/shared';

/** Injects the admin-controlled colours and fonts as CSS variables. No rebuild needed when they change. */
export function BrandTheme({ settings }: { settings: Partial<SiteSettings> | null }) {
  const primary = clampColor(settings?.primary_color, '#0F2A4A');
  const accent = clampColor(settings?.accent_color, '#0D9488');
  const heading = safeFontName(settings?.font_heading, 'Plus Jakarta Sans');
  const body = safeFontName(settings?.font_body, 'Inter');
  const css = `:root{--color-primary:${primary};--color-primary-hover:color-mix(in srgb,${primary} 85%,white);--color-accent:${accent};--color-accent-soft:color-mix(in srgb,${accent} 14%,white);--font-heading:"${heading}";--font-body:"${body}"}body{font-family:var(--font-body),system-ui,sans-serif}h1,h2,h3,.font-heading{font-family:var(--font-heading),system-ui,sans-serif}`;
  const families = Array.from(new Set([heading, body])).map((f) => `family=${f.replace(/ /g, '+')}:wght@400;500;600;700`).join('&');
  return (
    <>
      <link rel="preconnect" href="https://fonts.googleapis.com" />
      <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
      <link rel="stylesheet" href={`https://fonts.googleapis.com/css2?${families}&display=swap`} />
      <style dangerouslySetInnerHTML={{ __html: css }} />
    </>
  );
}
