import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { getGrants } from '@/lib/session';
import { signedViewUrl } from '@/lib/uploads';

/** Short-lived (5 min) signed URL for a document that belongs to an application or request this browser has logged in to. */
export async function GET(req: Request) {
  const id = new URL(req.url).searchParams.get('id');
  if (!id) return NextResponse.json({ error: 'Missing id.' }, { status: 400 });
  const ids = (await getGrants()).map((g) => g.id);
  if (!ids.length) return NextResponse.json({ error: 'Please log in again.' }, { status: 401 });
  const { data: doc } = await createAdminClient().from('application_documents').select('storage_path,application_id,transcript_id').eq('id', id).maybeSingle();
  if (!doc || !(ids.includes(doc.application_id) || ids.includes(doc.transcript_id))) return NextResponse.json({ error: 'Not found.' }, { status: 404 });
  const url = await signedViewUrl(doc.storage_path, 300);
  return url ? NextResponse.redirect(url) : NextResponse.json({ error: 'Unavailable.' }, { status: 500 });
}
