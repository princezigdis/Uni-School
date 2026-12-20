import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { signedViewUrl } from '@/lib/uploads';

/** Short-lived (5 min) signed URL for a document the signed-in applicant owns. RLS decides ownership. */
export async function GET(req: Request) {
  const id = new URL(req.url).searchParams.get('id');
  if (!id) return NextResponse.json({ error: 'Missing id.' }, { status: 400 });
  const sb = await createClient();
  const { data: doc } = await sb.from('application_documents').select('storage_path').eq('id', id).maybeSingle();
  if (!doc) return NextResponse.json({ error: 'Not found.' }, { status: 404 });
  const url = await signedViewUrl(doc.storage_path, 300);
  return url ? NextResponse.redirect(url) : NextResponse.json({ error: 'Unavailable.' }, { status: 500 });
}
