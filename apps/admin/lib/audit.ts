import 'server-only';
import { headers } from 'next/headers';
import { createAdminClient } from './supabase/admin';
import type { Staff } from './session';

/** Immutable record of who changed what. Called from every mutating action. */
export async function audit(staff: Staff, action: string, table: string | null, targetId: string | null, oldValue: unknown, newValue: unknown) {
  const h = await headers();
  const ip = h.get('x-forwarded-for')?.split(',')[0]?.trim() ?? h.get('x-real-ip') ?? null;
  await createAdminClient().from('audit_logs').insert({
    admin_id: staff.id, admin_email: staff.email, action, target_table: table, target_id: targetId,
    old_value: oldValue ?? null, new_value: newValue ?? null, ip_address: ip,
  });
}

/** Tells the portal to drop its cached branding / catalog so changes appear immediately. */
export async function purgePortal() {
  const url = process.env.NEXT_PUBLIC_PORTAL_URL, secret = process.env.REVALIDATE_SECRET;
  if (!url || !secret) return;
  try { await fetch(`${url.replace(/\/$/, '')}/api/revalidate`, { method: 'POST', headers: { 'x-revalidate-secret': secret }, cache: 'no-store' }); } catch { /* portal cache expires in 60s anyway */ }
}
