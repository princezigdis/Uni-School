import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

export async function POST() {
  const sb = await createClient();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Please log in.' }, { status: 401 });
  await sb.from('notifications').update({ read_at: new Date().toISOString() }).is('read_at', null);
  return NextResponse.json({ ok: true });
}
