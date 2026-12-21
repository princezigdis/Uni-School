import 'server-only';
import { emailLayout, formatKobo, sendEmail } from '@unigate/shared';
import type { SettleResult } from '@unigate/payments';
import { createAdminClient } from './supabase/admin';
import { DEFAULT_SETTINGS, portalUrl } from './config';

export async function brand() {
  const admin = createAdminClient();
  const { data } = await admin.from('site_settings').select('site_name, primary_color, support_email').limit(1).maybeSingle();
  return { siteName: data?.site_name ?? DEFAULT_SETTINGS.site_name, primary: data?.primary_color ?? '#0F2A4A', supportEmail: data?.support_email };
}

/** Confirmation emails after a payment is settled. Failures never block the payment flow. */
export async function notifyPaymentSettled(result: SettleResult) {
  if (result.status !== 'settled') return;
  try {
    const admin = createAdminClient();
    const b = await brand();
    const email: string | undefined = result.payment.payer_email ?? undefined;
    if (email) {
      const html = emailLayout(b, 'Payment confirmed',
        `<p>We received your payment of <strong>${formatKobo(result.payment.amount_kobo)}</strong>.</p><p>Payment reference: <code>${result.payment.reference}</code></p>${result.entityRef ? `<p>Your reference number is <strong style="font-size:20px">${result.entityRef}</strong>. Keep it safe: you need it, with your surname, to ${result.entityType === 'application' ? 'complete your application form' : 'follow your request'}.</p>` : ''}`,
        { label: 'Continue', url: `${portalUrl()}/continue` });
      await sendEmail({ to: email, subject: 'Payment confirmed', html });
    }
    for (const r of result.referees) {
      const html = emailLayout(b, 'Academic reference request',
        `<p>Dear ${r.referee_name},</p><p>An applicant has named you as an academic referee. Please complete the short reference form using the secure link below.</p>`,
        { label: 'Submit reference', url: `${portalUrl()}/referee/${r.token}` });
      await sendEmail({ to: r.referee_email, subject: 'Academic reference request', html });
    }
  } catch (e) { console.error('[notify] failed', e); }
}
