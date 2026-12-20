import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { signedViewUrl } from '@/lib/uploads';

/** Student-copy PDF download, only for the owner of a paid request. */
export async function GET(req: Request) {
  const ref = new URL(req.url).searchParams.get('ref') ?? '';
  const sb = await createClient();
  const { data: rec } = await sb.from('transcript_requests').select('generated_pdf_path,payment_status').eq('ref_number', ref).maybeSingle();
  if (!rec?.generated_pdf_path || rec.payment_status !== 'paid') return NextResponse.json({ error: 'Not available.' }, { status: 404 });
  const url = await signedViewUrl(rec.generated_pdf_path, 300);
  return url ? NextResponse.redirect(url) : NextResponse.json({ error: 'Unavailable.' }, { status: 500 });
}
