import 'server-only';
import { emailLayout, sendEmail } from '@unigate/shared';
import { createAdminClient } from './supabase/admin';

/** Email + in-app notification to an applicant. Never throws. */
export async function notifyUser(userId: string, title: string, body: string, link?: string, cta?: string) {
  try {
    const admin = createAdminClient();
    await admin.from('notifications').insert({ user_id: userId, title, body, link: link ?? null });
    const [{ data: u }, { data: s }] = await Promise.all([admin.auth.admin.getUserById(userId), admin.from('site_settings').select('site_name,primary_color,support_email').limit(1).maybeSingle()]);
    if (!u.user?.email) return;
    const portal = (process.env.NEXT_PUBLIC_PORTAL_URL ?? '').replace(/\/$/, '');
    await sendEmail({
      to: u.user.email, subject: title,
      html: emailLayout({ siteName: s?.site_name ?? 'Admissions', primary: s?.primary_color ?? '#0F2A4A', supportEmail: s?.support_email }, title, `<p>${body.replace(/</g, '&lt;')}</p>`, link && portal ? { label: cta ?? 'Open dashboard', url: `${portal}${link}` } : undefined),
    });
  } catch (e) { console.error('[notifyUser]', e); }
}
