'use server';
import { revalidatePath } from 'next/cache';
import { CATEGORY_ORDER } from '@unigate/shared';
import { requireArea } from '@/lib/session';
import { createAdminClient } from '@/lib/supabase/admin';
import { audit, purgePortal } from '@/lib/audit';
import { done, fail } from '@/lib/flash';

const s = (v: FormDataEntryValue | null, n = 300) => (typeof v === 'string' ? v.trim().slice(0, n) : '');
const slugify = (t: string) => t.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 80);

export async function saveProgram(fd: FormData) {
  const staff = await requireArea('forms', 'write');
  const id = s(fd.get('id')), back = id ? `/programs?edit=${id}` : '/programs';
  const category = s(fd.get('category'));
  if (!(CATEGORY_ORDER as string[]).includes(category)) fail(back, 'Choose a category.');
  const title = s(fd.get('title')), code = s(fd.get('code'), 30).toUpperCase(), slug = slugify(s(fd.get('slug')) || title);
  if (title.length < 3 || code.length < 2 || !slug) fail(back, 'Title, code and slug are required.');
  let requirements: unknown = {};
  try { requirements = JSON.parse(s(fd.get('requirements_json'), 8000) || '{}'); if (typeof requirements !== 'object' || Array.isArray(requirements) || !requirements) throw new Error(); }
  catch { fail(back, 'Requirements must be a valid JSON object.'); }
  const modes = s(fd.get('study_modes')).split(',').map((m) => m.trim()).filter(Boolean);
  const date = (k: string) => { const v = s(fd.get(k)); return v ? new Date(v).toISOString() : null; };
  const row = {
    code, slug, title, category, faculty: s(fd.get('faculty')), department: s(fd.get('department')), study_modes: modes.length ? modes : ['Full-Time'],
    session_label: s(fd.get('session_label')) || 'Current', fee_item_id: s(fd.get('fee_item_id')) || null, requirements_json: requirements,
    quota: fd.get('quota') ? Number(fd.get('quota')) : null, opens_at: date('opens_at'), closes_at: date('closes_at'), is_active: fd.get('is_active') === 'on',
  };
  if (!row.faculty || !row.department) fail(back, 'Faculty and department are required.');
  const admin = createAdminClient();
  if (id) {
    const { data: old } = await admin.from('programs').select('*').eq('id', id).maybeSingle();
    const { error } = await admin.from('programs').update(row).eq('id', id);
    if (error) fail(back, error.code === '23505' ? 'That code or slug is already used.' : 'Could not save.');
    await audit(staff, 'program.update', 'programs', id, old, row);
  } else {
    const { data, error } = await admin.from('programs').insert(row).select('id').single();
    if (error) fail(back, error.code === '23505' ? 'That code or slug is already used.' : 'Could not save.');
    await audit(staff, 'program.create', 'programs', data.id, null, row);
  }
  await purgePortal(); revalidatePath('/programs');
  done('/programs', 'Programme saved.');
}

export async function toggleProgram(fd: FormData) {
  const staff = await requireArea('forms', 'write');
  const id = s(fd.get('id')), active = fd.get('active') === '1';
  await createAdminClient().from('programs').update({ is_active: active }).eq('id', id);
  await audit(staff, active ? 'program.restore' : 'program.archive', 'programs', id, { is_active: !active }, { is_active: active });
  await purgePortal(); revalidatePath('/programs');
  done('/programs', active ? 'Programme restored.' : 'Programme archived.');
}
