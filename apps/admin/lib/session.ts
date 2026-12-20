import 'server-only';
import { redirect } from 'next/navigation';
import { can, type Area, type Role } from '@unigate/shared';
import { createClient } from './supabase/server';
import { createAdminClient } from './supabase/admin';

export interface Staff { id: string; user_id: string; email: string; full_name: string; role: Role }

export const require2fa = () => (process.env.ADMIN_REQUIRE_2FA ?? 'true') !== 'false';

/** Signed-in, active staff member with the second factor satisfied (when enforced). Redirects otherwise. */
export async function requireStaff(opts: { skipMfa?: boolean } = {}): Promise<Staff> {
  const sb = await createClient();
  const { data: { user } } = await sb.auth.getUser();
  if (!user || !user.email) redirect('/login');

  const admin = createAdminClient();
  const email = user.email.toLowerCase();
  let { data: staff } = await admin.from('admin_users').select('*').eq('user_id', user.id).maybeSingle();
  if (!staff && user.email_confirmed_at) {
    // First login of an invited staff member: bind the auth user to the staff record by verified email.
    const { data: byEmail } = await admin.from('admin_users').select('*').eq('email', email).is('user_id', null).maybeSingle();
    if (byEmail) { await admin.from('admin_users').update({ user_id: user.id }).eq('id', byEmail.id); staff = { ...byEmail, user_id: user.id }; }
  }
  if (!staff || !staff.is_active) { await sb.auth.signOut(); redirect('/login?error=not_staff'); }

  if (!opts.skipMfa && require2fa()) {
    const { data: aal } = await sb.auth.mfa.getAuthenticatorAssuranceLevel();
    if (aal?.nextLevel === 'aal1') redirect('/security?required=1');      // no factor enrolled yet
    if (aal?.currentLevel !== 'aal2') redirect('/mfa');                    // factor enrolled but not verified this session
  }
  return { id: staff.id, user_id: user.id, email, full_name: staff.full_name, role: staff.role as Role };
}

/** Use at the top of pages and actions. Throws a redirect to /forbidden when the role lacks access. */
export async function requireArea(area: Area, need: 'read' | 'write' = 'read'): Promise<Staff> {
  const s = await requireStaff();
  if (!can(s.role, area, need)) redirect('/forbidden');
  return s;
}
