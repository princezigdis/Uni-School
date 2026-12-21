import 'server-only';
import { emailLayout, sendEmail } from '@unigate/shared';
import { createAdminClient } from './supabase/admin';

/** Email to an applicant (no accounts: we use the email they gave when they started). Never throws. */
export async function notifyUser(email: string | null | undefined, title: string, body: string, link?: string, cta?: string) {
  try {
    const admin = createAdminClient();
    if (!email) return;
    const { data: s } = await admin.from('site_settings').select('site_name,primary_color,support_email').limit(1).maybeSingle();
    const portal = (process.env.NEXT_PUBLIC_PORTAL_URL ?? '').replace(/\/$/, '');
    await sendEmail({
      to: email, subject: title,
      html: emailLayout({ siteName: s?.site_name ?? 'Admissions', primary: s?.primary_color ?? '#0F2A4A', supportEmail: s?.support_email }, title, `<p>${body.replace(/</g, '&lt;')}</p>`, link && portal ? { label: cta ?? 'Continue', url: `${portal}/continue` } : undefined),
    });
  } catch (e) { console.error('[notifyUser]', e); }
}
