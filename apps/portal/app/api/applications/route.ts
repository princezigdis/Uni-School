import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { getCatalog, getPublicConfig, programIsOpen } from '@/lib/config';

/** Create (or return) the signed-in applicant's draft for a programme. */
export async function POST(req: Request) {
  const sb = await createClient();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Please log in.' }, { status: 401 });
  const body = (await req.json().catch(() => ({}))) as { slug?: string; start?: Record<string, string> };
  const slug = body.slug;
  const { programs } = await getCatalog();
  const program = programs.find((p) => p.slug === slug);
  if (!program) return NextResponse.json({ error: 'Programme not found.' }, { status: 404 });
  const { session } = await getPublicConfig();
  const open = programIsOpen(program, session?.closes_at);
  if (!open.open) return NextResponse.json({ error: open.reason }, { status: 409 });

  const { data: existing } = await sb.from('applications').select('ref_number,status')
    .eq('program_id', program.id).neq('status', 'rejected').order('created_at', { ascending: false }).limit(1).maybeSingle();
  if (existing) return NextResponse.json({ ref: existing.ref_number, status: existing.status, existing: true });

  const st = body.start ?? {};
  const clean = (v: unknown, n = 80) => (typeof v === 'string' ? v.trim().slice(0, n) : '');
  const phone = clean(st.phone, 20) || ((user.user_metadata?.phone as string | undefined) ?? '');
  const form_data: Record<string, string> = {};
  if (phone) form_data.phone = phone;
  for (const k of ['surname', 'first_name', 'middle_name', 'other_name', 'nationality'] as const) { const v = clean(st[k]); if (v) form_data[k] = v; }
  const { data, error } = await sb.from('applications').insert({ user_id: user.id, program_id: program.id, form_data }).select('ref_number,status').single();
  if (error) return NextResponse.json({ error: 'Could not start your application. Please try again.' }, { status: 500 });
  return NextResponse.json({ ref: data.ref_number, status: data.status });
}
