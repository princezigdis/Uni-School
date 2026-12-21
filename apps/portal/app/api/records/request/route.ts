import { NextResponse } from 'next/server';
import { RECORD_SERVICES } from '@unigate/shared';
import { addGrant } from '@/lib/session';
import { createAdminClient } from '@/lib/supabase/admin';
import { clientIp, rateLimit } from '@/lib/ratelimit';

const s = (v: unknown, max = 200) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

export async function POST(req: Request) {
  if (!rateLimit(`recreq:${clientIp(req)}`, 10, 3_600_000)) return NextResponse.json({ error: 'Too many requests. Try again later.' }, { status: 429 });
  const b = (await req.json().catch(() => null)) as Record<string, any> | null;
  const svc = RECORD_SERVICES.find((x) => x.code === b?.service_code);
  if (!b || !svc) return NextResponse.json({ error: 'Choose a valid service.' }, { status: 400 });
  const contact = s(b.contact_email, 120).toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(contact)) return NextResponse.json({ error: 'Enter a valid email address for receipts and updates.' }, { status: 400 });
  const phone = s(b.contact_phone, 20);
  if (!/^[0-9+ ]{8,15}$/.test(phone)) return NextResponse.json({ error: 'Enter a valid phone number.' }, { status: 400 });
  const delivery = svc.delivery.find((d) => d.value === b.delivery_method);
  if (!delivery) return NextResponse.json({ error: 'Choose a delivery method.' }, { status: 400 });

  const matric = s(b.matric_number, 40), name = s(b.full_name, 120);
  if (matric.length < 3 || name.split(/\s+/).length < 2) return NextResponse.json({ error: 'Enter your matriculation number and full name as at graduation.' }, { status: 400 });
  const destEmail = s(b.destination_email, 120), destAddr = s(b.destination_address, 400);
  if (delivery.needsEmail && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(destEmail)) return NextResponse.json({ error: 'Enter a valid destination email.' }, { status: 400 });
  if (delivery.needsAddress && destAddr.length < 10) return NextResponse.json({ error: 'Enter the full delivery address.' }, { status: 400 });
  const year = Number(b.graduation_year);
  if (!Number.isInteger(year) || year < 1960 || year > new Date().getFullYear() + 1) return NextResponse.json({ error: 'Enter a valid graduation year.' }, { status: 400 });

  const { data, error } = await createAdminClient().from('transcript_requests').insert({
    contact_email: contact, contact_phone: phone, phone_is_whatsapp: b.phone_is_whatsapp === true, service_code: svc.code, matric_number: matric, full_name: name, graduation_year: year,
    faculty: s(b.faculty, 120), department: s(b.department, 120), programme: s(b.programme, 160),
    destination_name: s(b.destination_name, 160), destination_email: destEmail || null, destination_address: destAddr || null,
    recipient_phone: s(b.recipient_phone, 20) || null, delivery_method: delivery.value,
    details: { quantity: svc.perUnit ? Math.min(20, Math.max(1, Number(b.quantity) || 1)) : 1, name_changed: !!b.name_changed },
  }).select('id,ref_number').single();
  if (error) return NextResponse.json({ error: 'Could not create your request.' }, { status: 500 });
  await addGrant({ k: 'r', id: data.id, ref: data.ref_number });
  return NextResponse.json({ ref: data.ref_number });
}
