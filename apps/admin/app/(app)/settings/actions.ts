'use server';
import { revalidatePath } from 'next/cache';
import { CATEGORY_ORDER, clampColor, safeFontName, validateSchemaShape, type Role } from '@unigate/shared';
import { requireArea } from '@/lib/session';
import { createAdminClient } from '@/lib/supabase/admin';
import { audit, purgePortal } from '@/lib/audit';
import { done, fail } from '@/lib/flash';

const s = (v: FormDataEntryValue | null, n = 300) => (typeof v === 'string' ? v.trim().slice(0, n) : '');
const ROLES: Role[] = ['super_admin', 'admissions_officer', 'records_officer', 'finance', 'auditor'];
const IMG = ['image/jpeg', 'image/png', 'image/webp', 'image/svg+xml', 'image/x-icon', 'image/vnd.microsoft.icon'];

function diff(a: Record<string, any> | null, b: Record<string, any>) {
  const o: Record<string, any> = {}, n: Record<string, any> = {};
  for (const k of Object.keys(b)) if (JSON.stringify(a?.[k]) !== JSON.stringify(b[k])) { o[k] = a?.[k] ?? null; n[k] = b[k]; }
  return { o, n };
}

// ---------------------------------------------------------------- branding
export async function saveBranding(fd: FormData) {
  const staff = await requireArea('branding', 'write');
  const P = '/settings/branding';
  const admin = createAdminClient();
  const { data: old } = await admin.from('site_settings').select('*').limit(1).maybeSingle();
  if (!old) fail(P, 'Settings row is missing.');
  const patch: Record<string, any> = {
    site_name: s(fd.get('site_name'), 120) || old.site_name, short_name: s(fd.get('short_name'), 30) || old.short_name,
    tagline: s(fd.get('tagline'), 160), hero_title: s(fd.get('hero_title'), 120), hero_subtitle: s(fd.get('hero_subtitle'), 240), footer_text: s(fd.get('footer_text'), 200),
    primary_color: clampColor(s(fd.get('primary_color')), old.primary_color ?? '#0F2A4A'), accent_color: clampColor(s(fd.get('accent_color')), old.accent_color ?? '#0D9488'),
    font_heading: safeFontName(s(fd.get('font_heading')), old.font_heading ?? 'Plus Jakarta Sans'), font_body: safeFontName(s(fd.get('font_body')), old.font_body ?? 'Inter'),
    support_email: s(fd.get('support_email'), 120) || null, support_phone: s(fd.get('support_phone'), 30) || null, whatsapp_number: s(fd.get('whatsapp_number'), 30) || null,
    maintenance_mode: fd.get('maintenance_mode') === 'on', maintenance_message: s(fd.get('maintenance_message'), 300),
    social_links: Object.fromEntries(['facebook', 'x', 'instagram', 'youtube', 'linkedin'].map((k) => [k, s(fd.get(`social_${k}`), 200)]).filter(([, v]) => /^https?:\/\//.test(v as string))),
    updated_by: staff.user_id,
  };
  if (patch.support_email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(patch.support_email)) fail(P, 'Support email is not valid.');
  for (const [field, col] of [['logo_light', 'logo_light_url'], ['logo_dark', 'logo_dark_url'], ['favicon', 'favicon_url'], ['hero_banner', 'hero_banner_url']] as const) {
    const f = fd.get(field);
    if (f instanceof File && f.size > 0) {
      if (!IMG.includes(f.type)) fail(P, `${field.replace('_', ' ')}: use PNG, JPG, WebP, SVG or ICO.`);
      if (f.size > 3 * 1024 * 1024) fail(P, `${field.replace('_', ' ')} must be 3 MB or smaller.`);
      const ext = f.type === 'image/svg+xml' ? 'svg' : f.type === 'image/x-icon' || f.type === 'image/vnd.microsoft.icon' ? 'ico' : f.type.split('/')[1];
      const path = `${field}-${Date.now()}.${ext}`;
      const { error } = await admin.storage.from('branding').upload(path, Buffer.from(await f.arrayBuffer()), { contentType: f.type, cacheControl: '3600' });
      if (error) fail(P, `Could not upload ${field.replace('_', ' ')}.`);
      patch[col] = admin.storage.from('branding').getPublicUrl(path).data.publicUrl;
    } else if (fd.get(`remove_${field}`) === 'on') patch[col] = null;
  }
  await admin.from('site_settings').update(patch).eq('id', old.id);
  const { o, n } = diff(old, patch); delete o.updated_by; delete n.updated_by;
  await audit(staff, 'branding.update', 'site_settings', old.id, o, n);
  await purgePortal(); revalidatePath(P);
  done(P, 'Branding saved. The public site updates within seconds.');
}

// ---------------------------------------------------------------- banners
export async function saveBanner(fd: FormData) {
  const staff = await requireArea('branding', 'write');
  const P = '/settings/banners', id = s(fd.get('id'));
  const date = (k: string) => { const v = s(fd.get(k)); return v ? new Date(v).toISOString() : null; };
  const row = { title: s(fd.get('title'), 80), message: s(fd.get('message'), 300), style: s(fd.get('style')) || 'info', cta_label: s(fd.get('cta_label'), 40) || null, cta_url: s(fd.get('cta_url'), 300) || null,
    sort_order: Number(fd.get('sort_order')) || 0, is_active: fd.get('is_active') === 'on', starts_at: date('starts_at'), ends_at: date('ends_at') };
  if (!row.title || !row.message) fail(P, 'Title and message are required.');
  if (!['info', 'warning', 'success', 'danger'].includes(row.style)) fail(P, 'Invalid style.');
  if (row.cta_url && !/^(\/|https?:\/\/)/.test(row.cta_url)) fail(P, 'Button link must start with / or https://');
  const admin = createAdminClient();
  if (id) { const { data: old } = await admin.from('banners').select('*').eq('id', id).maybeSingle(); await admin.from('banners').update(row).eq('id', id); await audit(staff, 'banner.update', 'banners', id, old, row); }
  else { const { data } = await admin.from('banners').insert(row).select('id').single(); await audit(staff, 'banner.create', 'banners', data?.id ?? null, null, row); }
  await purgePortal(); revalidatePath(P); done(P, 'Banner saved.');
}
export async function deleteBanner(fd: FormData) {
  const staff = await requireArea('branding', 'write'); const id = s(fd.get('id'));
  const admin = createAdminClient(); const { data: old } = await admin.from('banners').select('*').eq('id', id).maybeSingle();
  await admin.from('banners').delete().eq('id', id); await audit(staff, 'banner.delete', 'banners', id, old, null);
  await purgePortal(); revalidatePath('/settings/banners'); done('/settings/banners', 'Banner deleted.');
}

// ---------------------------------------------------------------- fees
export async function saveFee(fd: FormData) {
  const staff = await requireArea('fees', 'write');
  const P = '/settings/fees', id = s(fd.get('id'));
  const amount = Number(s(fd.get('amount_naira')));
  if (!Number.isFinite(amount) || amount < 0 || amount > 100_000_000) fail(P, 'Enter a valid amount in naira.');
  const patch = { amount_naira: Math.round(amount * 100) / 100, pass_gateway_fee: fd.get('pass_gateway_fee') === 'on', is_active: fd.get('is_active') === 'on' };
  const admin = createAdminClient();
  const { data: old } = await admin.from('fee_items').select('code,amount_naira,pass_gateway_fee,is_active').eq('id', id).maybeSingle();
  if (!old) fail(P, 'Fee not found.');
  await admin.from('fee_items').update(patch).eq('id', id);
  await audit(staff, 'fee.update', 'fee_items', id, old, { ...patch, code: old.code });
  await purgePortal(); revalidatePath(P); done(P, `${old.code} updated.`);
}
export async function createFee(fd: FormData) {
  const staff = await requireArea('fees', 'write');
  const P = '/settings/fees';
  const code = s(fd.get('code'), 40).toUpperCase().replace(/[^A-Z0-9_]/g, '_'), name = s(fd.get('name'), 120), amount = Number(s(fd.get('amount_naira')));
  if (!code.startsWith('FEE_') || !name || !Number.isFinite(amount) || amount < 0) fail(P, 'Code must start with FEE_, and name and amount are required.');
  const row = { code, name, amount_naira: amount, category: s(fd.get('category')) || 'other' };
  const { data, error } = await createAdminClient().from('fee_items').insert(row).select('id').single();
  if (error) fail(P, error.code === '23505' ? 'That code already exists.' : 'Could not create the fee.');
  await audit(staff, 'fee.create', 'fee_items', data.id, null, row); await purgePortal(); revalidatePath(P); done(P, 'Fee created.');
}

// ---------------------------------------------------------------- form builder
export async function saveFormSchema(fd: FormData) {
  const staff = await requireArea('forms', 'write');
  const category = s(fd.get('category'));
  const P = `/settings/forms?category=${category}`;
  if (!(CATEGORY_ORDER as string[]).includes(category)) fail('/settings/forms', 'Unknown category.');
  let schema: any;
  try { schema = JSON.parse(String(fd.get('schema') ?? '')); } catch { fail(P, 'The form definition is not valid JSON.'); }
  schema.steps.forEach((st: any, i: number) => { st.step_number = i + 2; });
  const problem = validateSchemaShape(schema);
  if (problem) fail(P, problem);
  const admin = createAdminClient();
  const { data: old } = await admin.from('form_schemas').select('steps_json,version').eq('program_category', category).maybeSingle();
  if (old) await admin.from('form_schemas').update({ steps_json: schema, version: old.version + 1 }).eq('program_category', category);
  else await admin.from('form_schemas').insert({ program_category: category, steps_json: schema });
  await audit(staff, 'form.update', 'form_schemas', category, { version: old?.version, steps: old?.steps_json?.steps?.length }, { version: (old?.version ?? 0) + 1, steps: schema.steps.length });
  await purgePortal(); revalidatePath('/settings/forms'); done(P, 'Form saved. New applicants see it immediately.');
}

// ---------------------------------------------------------------- faqs & sessions
export async function saveFaq(fd: FormData) {
  const staff = await requireArea('branding', 'write'); const P = '/settings/content', id = s(fd.get('id'));
  const row = { question: s(fd.get('question'), 200), answer: s(fd.get('answer'), 1500), category: s(fd.get('category'), 40) || 'General', sort_order: Number(fd.get('sort_order')) || 0, is_active: fd.get('is_active') === 'on' };
  if (!row.question || !row.answer) fail(P, 'Question and answer are required.');
  const admin = createAdminClient();
  if (id) await admin.from('faqs').update(row).eq('id', id); else await admin.from('faqs').insert(row);
  await audit(staff, id ? 'faq.update' : 'faq.create', 'faqs', id || null, null, row); revalidatePath(P); done(P, 'FAQ saved.');
}
export async function deleteFaq(fd: FormData) {
  const staff = await requireArea('branding', 'write'); const id = s(fd.get('id'));
  await createAdminClient().from('faqs').delete().eq('id', id); await audit(staff, 'faq.delete', 'faqs', id, null, null); revalidatePath('/settings/content'); done('/settings/content', 'FAQ deleted.');
}
export async function saveSession(fd: FormData) {
  const staff = await requireArea('branding', 'write'); const P = '/settings/content', id = s(fd.get('id'));
  const closes = s(fd.get('closes_at')); if (!closes) fail(P, 'A closing date is required.');
  const row = { label: s(fd.get('label'), 80), opens_at: s(fd.get('opens_at')) ? new Date(s(fd.get('opens_at'))).toISOString() : null, closes_at: new Date(closes).toISOString(), is_active: fd.get('is_active') === 'on' };
  if (!row.label) fail(P, 'Label is required.');
  const admin = createAdminClient();
  if (id) await admin.from('admission_sessions').update(row).eq('id', id); else await admin.from('admission_sessions').insert(row);
  await audit(staff, id ? 'session.update' : 'session.create', 'admission_sessions', id || null, null, row); await purgePortal(); revalidatePath(P); done(P, 'Session saved.');
}

// ---------------------------------------------------------------- staff
export async function addStaff(fd: FormData) {
  const staff = await requireArea('staff', 'write'); const P = '/settings/staff';
  const email = s(fd.get('email'), 120).toLowerCase(), name = s(fd.get('full_name'), 120), role = s(fd.get('role')) as Role;
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || !name || !ROLES.includes(role)) fail(P, 'Enter a valid email, name and role.');
  const admin = createAdminClient();
  const { data: row, error } = await admin.from('admin_users').insert({ email, full_name: name, role }).select('id').single();
  if (error) fail(P, error.code === '23505' ? 'That email is already staff.' : 'Could not add staff.');
  // Invite by email. If the person already has an auth account the invite fails harmlessly and first login links them.
  const { error: inviteErr } = await admin.auth.admin.inviteUserByEmail(email, { redirectTo: `${(process.env.NEXT_PUBLIC_ADMIN_URL ?? '').replace(/\/$/, '')}/login` });
  await audit(staff, 'staff.add', 'admin_users', row.id, null, { email, role });
  done(P, inviteErr ? `Staff added. No invite was sent (${inviteErr.message}); they can sign in if they already have an account.` : 'Staff added and invited by email.');
}
export async function updateStaff(fd: FormData) {
  const staff = await requireArea('staff', 'write'); const P = '/settings/staff';
  const id = s(fd.get('id')), role = s(fd.get('role')) as Role, active = fd.get('is_active') === 'on';
  if (!ROLES.includes(role)) fail(P, 'Invalid role.');
  const admin = createAdminClient();
  const { data: old } = await admin.from('admin_users').select('*').eq('id', id).maybeSingle();
  if (!old) fail(P, 'Staff member not found.');
  if (old.id === staff.id && (!active || role !== staff.role)) fail(P, 'You cannot change your own role or deactivate yourself.');
  if (old.role === 'super_admin' && (!active || role !== 'super_admin')) {
    const { count } = await admin.from('admin_users').select('id', { count: 'exact', head: true }).eq('role', 'super_admin').eq('is_active', true);
    if ((count ?? 0) <= 1) fail(P, 'There must always be at least one active super admin.');
  }
  await admin.from('admin_users').update({ role, is_active: active }).eq('id', id);
  await audit(staff, 'staff.update', 'admin_users', id, { role: old.role, is_active: old.is_active }, { role, is_active: active });
  revalidatePath(P); done(P, 'Staff updated.');
}
export async function resetStaff2fa(fd: FormData) {
  const staff = await requireArea('staff', 'write'); const P = '/settings/staff'; const id = s(fd.get('id'));
  const admin = createAdminClient();
  const { data: m } = await admin.from('admin_users').select('user_id,email').eq('id', id).maybeSingle();
  if (!m?.user_id) fail(P, 'This person has not signed in yet, so there is no 2FA to reset.');
  const { data } = await admin.auth.admin.mfa.listFactors({ userId: m.user_id });
  for (const f of data?.factors ?? []) await admin.auth.admin.mfa.deleteFactor({ id: f.id, userId: m.user_id });
  await audit(staff, 'staff.reset_2fa', 'admin_users', id, null, { email: m.email });
  done(P, '2FA reset. They will be asked to set it up again at next sign-in.');
}
