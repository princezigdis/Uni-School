import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { getCatalog, getPublicConfig, programIsOpen } from '@/lib/config';
import { emailLayout, sendEmail } from '@unigate/shared';
import { brand } from '@/lib/notify';
import { portalUrl } from '@/lib/config';
import { addGrant } from '@/lib/session';
import { COUNTRIES } from '@/lib/countries';
import { clientIp, rateLimit } from '@/lib/ratelimit';

const t = (v: unknown, n = 60) => (typeof v === 'string' ? v.trim().replace(/\s+/g, ' ').slice(0, n) : '');

/** Start form -> create the application and give the applicant a reference number. No account is created. */
export async function POST(req: Request) {
  if (!rateLimit(`start:${clientIp(req)}`, 8, 3_600_000)) return NextResponse.json({ error: 'Too many attempts. Please try again later.' }, { status: 429 });
  const b = (await req.json().catch(() => null)) as Record<string, string> | null;
  if (!b) return NextResponse.json({ error: 'Invalid request.' }, { status: 400 });
  const surname = t(b.surname), first = t(b.first_name), email = t(b.email, 120).toLowerCase(), phone = t(b.phone, 20), nationality = t(b.nationality, 60);
  if (surname.length < 2 || first.length < 2) return NextResponse.json({ error: 'Enter your surname and first name.' }, { status: 400 });
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return NextResponse.json({ error: 'Enter a valid email address.' }, { status: 400 });
  if (!/^[0-9+ ]{8,15}$/.test(phone)) return NextResponse.json({ error: 'Enter a valid mobile number.' }, { status: 400 });
  if (!COUNTRIES.includes(nationality)) return NextResponse.json({ error: 'Choose your nationality.' }, { status: 400 });

  const { programs } = await getCatalog();
  const program = programs.find((p) => p.slug === b.slug && p.is_active);
  if (!program) return NextResponse.json({ error: 'Choose a programme.' }, { status: 400 });
  const { session } = await getPublicConfig();
  const open = programIsOpen(program, session?.closes_at);
  if (!open.open) return NextResponse.json({ error: open.reason }, { status: 409 });

  const form_data: Record<string, string> = { surname, first_name: first, nationality, phone, email };
  if (t(b.middle_name)) form_data.middle_name = t(b.middle_name);
  if (t(b.other_name)) form_data.other_name = t(b.other_name);
  const { data: app, error } = await createAdminClient().from('applications')
    .insert({ program_id: program.id, form_data, contact_email: email, status: 'awaiting_payment' }).select('id,ref_number').single();
  if (error || !app) return NextResponse.json({ error: 'Could not start your application. Please try again.' }, { status: 500 });

  const grant = { k: 'a' as const, id: app.id, ref: app.ref_number };
  await addGrant(grant);
  try {
    const b2 = await brand();
    await sendEmail({ to: email, subject: 'Your application reference number', html: emailLayout(b2, 'Your reference number',
      `<p>Your reference number is <strong style="font-size:20px">${app.ref_number}</strong>.</p><p>Use it to pay the application fee, then, with your surname, to complete your application form.</p>`,
      { label: 'Pay application fee', url: `${portalUrl()}/pay/${app.ref_number}` }) });
  } catch (e) { console.error('[start] email failed', e); }
  return NextResponse.json({ ref: app.ref_number });
}
