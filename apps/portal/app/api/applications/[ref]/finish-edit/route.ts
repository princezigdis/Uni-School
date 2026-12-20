import { NextResponse } from 'next/server';
import { validateAll, type FormSchema } from '@unigate/shared';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';

/** Ends the one-time paid edit window after re-validating the corrected application. */
export async function POST(_req: Request, { params }: { params: Promise<{ ref: string }> }) {
  const { ref } = await params;
  const sb = await createClient();
  const { data: app } = await sb.from('applications').select('id,form_data,edit_unlocked,program:programs(category)').eq('ref_number', ref).maybeSingle();
  if (!app) return NextResponse.json({ error: 'Not found.' }, { status: 404 });
  if (!app.edit_unlocked) return NextResponse.json({ error: 'Editing is not unlocked for this application.' }, { status: 409 });
  const { data: schema } = await sb.from('form_schemas').select('steps_json').eq('program_category', (app as any).program?.category).maybeSingle();
  const errors = validateAll((schema?.steps_json as FormSchema | undefined)?.steps ?? [], app.form_data);
  if (Object.keys(errors).length) return NextResponse.json({ error: 'Please fix the highlighted fields first.', errors }, { status: 422 });
  await createAdminClient().from('applications').update({ edit_unlocked: false }).eq('id', app.id);
  return NextResponse.json({ ok: true });
}
