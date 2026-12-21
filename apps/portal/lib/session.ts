import 'server-only';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { createAdminClient } from './supabase/admin';

/** Applicants have no accounts. A signed cookie lists the applications / records requests this browser may open. */
export const SESSION_COOKIE = '__uni_session';
export interface Grant { k: 'a' | 'r'; id: string; ref: string }
const MAX_AGE = 60 * 60 * 24 * 14;

const secret = () => createHmac('sha256', 'uni-session-v1').update(process.env.SUPABASE_SERVICE_ROLE_KEY ?? 'dev-only').digest();
const sign = (p: string) => createHmac('sha256', secret()).update(p).digest('base64url');

export function encode(grants: Grant[]): string {
  const p = Buffer.from(JSON.stringify({ g: grants.slice(-6), exp: Date.now() + MAX_AGE * 1000 })).toString('base64url');
  return `${p}.${sign(p)}`;
}
function decode(v: string | undefined): Grant[] {
  if (!v) return [];
  const [p, s] = v.split('.');
  if (!p || !s) return [];
  const a = Buffer.from(sign(p)), b = Buffer.from(s);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return [];
  try { const j = JSON.parse(Buffer.from(p, 'base64url').toString()); return j.exp > Date.now() && Array.isArray(j.g) ? j.g : []; } catch { return []; }
}

export async function getGrants(): Promise<Grant[]> { return decode((await cookies()).get(SESSION_COOKIE)?.value); }
export async function hasGrant(k: 'a' | 'r', ref: string): Promise<Grant | null> {
  return (await getGrants()).find((g) => g.k === k && g.ref === ref) ?? null;
}
/** Adds a grant to the browser's session (route handlers and server actions only). */
export async function addGrant(g: Grant) {
  const store = await cookies();
  const rest = decode(store.get(SESSION_COOKIE)?.value).filter((x) => !(x.k === g.k && x.ref === g.ref));
  store.set(SESSION_COOKIE, encode([...rest, g]), { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', path: '/', maxAge: MAX_AGE });
}
export async function clearSession() { (await cookies()).delete(SESSION_COOKIE); }

/** Page guard: the visitor must have entered this reference number + surname (or just paid for it). */
export async function requireGrant(k: 'a' | 'r', ref: string): Promise<Grant> {
  const g = await hasGrant(k, ref);
  if (!g) redirect('/continue');
  return g;
}

/** Reference number + surname check. The same answer for "no such reference" and "wrong surname". */
export async function findByRefAndSurname(refRaw: string, surnameRaw: string): Promise<Grant | null> {
  const ref = refRaw.trim().toUpperCase().replace(/\s+/g, ''), surname = surnameRaw.trim().toLowerCase();
  if (!ref || !surname) return null;
  const admin = createAdminClient();
  if (/^\d{10}$/.test(ref)) {
    const { data } = await admin.from('applications').select('id,ref_number,surname_norm').eq('ref_number', ref).maybeSingle();
    return data && data.surname_norm === surname ? { k: 'a', id: data.id, ref: data.ref_number } : null;
  }
  if (ref.startsWith('REC-')) {
    const { data } = await admin.from('transcript_requests').select('id,ref_number,surname_norm').eq('ref_number', ref).maybeSingle();
    return data && data.surname_norm === surname ? { k: 'r', id: data.id, ref: data.ref_number } : null;
  }
  return null;
}
