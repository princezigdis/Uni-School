import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { hasGrant } from '@/lib/session';
import { signedViewUrl } from '@/lib/uploads';

/** Student-copy PDF download, only after logging in to a paid request. */
export async function GET(req: Request) {
  const ref = new URL(req.url).searchParams.get('ref') ?? '';
  const g = await hasGrant('r', ref);
  if (!g) return NextResponse.json({ error: 'Please log in again.' }, { status: 401 });
  const { data: rec } = await createAdminClient().from('transcript_requests').select('generated_pdf_path,payment_status').eq('id', g.id).maybeSingle();
  if (!rec?.generated_pdf_path || rec.payment_status !== 'paid') return NextResponse.json({ error: 'Not available.' }, { status: 404 });
  const url = await signedViewUrl(rec.generated_pdf_path, 300);
  return url ? NextResponse.redirect(url) : NextResponse.json({ error: 'Unavailable.' }, { status: 500 });
}
