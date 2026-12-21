import { escapeHtml } from './utils';

export interface EmailBrand { siteName: string; primary: string; supportEmail?: string | null }

export function emailLayout(brand: EmailBrand, heading: string, bodyHtml: string, cta?: { label: string; url: string }): string {
  const button = cta
    ? `<p style="margin:24px 0"><a href="${escapeHtml(cta.url)}" style="background:${brand.primary};color:#fff;padding:12px 20px;border-radius:8px;text-decoration:none;font-weight:600">${escapeHtml(cta.label)}</a></p>`
    : '';
  return `<div style="font-family:Arial,sans-serif;background:#f8fafc;padding:24px"><div style="max-width:560px;margin:auto;background:#fff;border:1px solid #e2e8f0;border-radius:12px;overflow:hidden">
<div style="background:${brand.primary};color:#fff;padding:16px 24px;font-weight:700">${escapeHtml(brand.siteName)}</div>
<div style="padding:24px;color:#0f172a;line-height:1.6"><h2 style="margin:0 0 12px">${escapeHtml(heading)}</h2>${bodyHtml}${button}
<p style="color:#475569;font-size:12px;margin-top:24px">${brand.supportEmail ? `Need help? Contact ${escapeHtml(brand.supportEmail)}.` : ''}</p></div></div></div>`;
}

/** Sends through Resend. Without RESEND_API_KEY it logs and returns false so local dev still works. */
export async function sendEmail(opts: { to: string | string[]; subject: string; html: string }): Promise<boolean> {
  // The school has switched email off: nothing is ever sent to anybody.
  if (process.env.ALLOW_EMAIL !== 'true') return false;
  const key = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  if (!key || !from) {
    console.warn(`[email] skipped (RESEND_API_KEY / EMAIL_FROM not set): ${opts.subject}`);
    return false;
  }
  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from, to: opts.to, subject: opts.subject, html: opts.html }),
    });
    if (!res.ok) console.error('[email] Resend error', res.status, await res.text());
    return res.ok;
  } catch (e) {
    console.error('[email] failed', e);
    return false;
  }
}
