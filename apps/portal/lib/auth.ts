import 'server-only';
import { redirect } from 'next/navigation';
import { createClient } from './supabase/server';

export async function getUser() {
  const sb = await createClient();
  const { data } = await sb.auth.getUser();
  return data.user;
}
export async function requireUser(next = '/dashboard') {
  const user = await getUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(next)}`);
  return user;
}
