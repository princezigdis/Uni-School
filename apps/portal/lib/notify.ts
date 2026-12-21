import 'server-only';
import type { SettleResult } from '@unigate/payments';
import { createAdminClient } from './supabase/admin';
import { DEFAULT_SETTINGS } from './config';

export async function brand() {
  const admin = createAdminClient();
  const { data } = await admin.from('site_settings').select('site_name, primary_color, support_email').limit(1).maybeSingle();
  return { siteName: data?.site_name ?? DEFAULT_SETTINGS.site_name, primary: data?.primary_color ?? '#0F2A4A', supportEmail: data?.support_email };
}

/** Email is switched off: nothing is sent to anybody after a payment. Applicants keep their reference number on screen. */
export async function notifyPaymentSettled(_result: SettleResult) { /* intentionally empty */ }
