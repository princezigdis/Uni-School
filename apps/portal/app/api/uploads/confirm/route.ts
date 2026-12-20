import { NextResponse } from 'next/server';
import type { FormSchema } from '@unigate/shared';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { BUCKET, RECORD_RULE, ruleFromField, schemaFileField, recordDocTypes } from '@/lib/uploads';

/** Registers an uploaded file after checking the REAL stored size and type (not what the browser claimed). */
export async function POST(req: Request) {
  const sb = await createClient();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Please log in.' }, { status: 401 });
  const b = (await req.json().catch(() => null)) as { kind?: string; ref?: string; doc_type?: string; path?: string; filename?: string } | null;
  if (!b?.kind || !b.ref || !b.doc_type || !b.path) return NextResponse.json({ error: 'Invalid request.' }, { status: 400 });
  if (!b.path.includes(`/${b.ref}/${b.doc_type}_`) || b.path.includes('..')) return NextResponse.json({ error: 'Invalid path.' }, { status: 400 });

  const admin = createAdminClient();
  let owner: { application_id?: string; transcript_id?: string }, rule;
  if (b.kind === 'application') {
    const { data: app } = await sb.from('applications').select('id,program:programs(category)').eq('ref_number', b.ref).maybeSingle();
    if (!app) return NextResponse.json({ error: 'Not found.' }, { status: 404 });
    const { data: schema } = await sb.from('form_schemas').select('steps_json').eq('program_category', (app as any).program.category).maybeSingle();
    const field = schemaFileField(schema?.steps_json as FormSchema, b.doc_type);
    if (!field) return NextResponse.json({ error: 'Unknown document type.' }, { status: 400 });
    owner = { application_id: app.id }; rule = ruleFromField(field);
  } else {
    const { data: rec } = await sb.from('transcript_requests').select('id,service_code').eq('ref_number', b.ref).maybeSingle();
    if (!rec || !recordDocTypes(rec.service_code).includes(b.doc_type)) return NextResponse.json({ error: 'Not found.' }, { status: 404 });
    owner = { transcript_id: rec.id }; rule = RECORD_RULE;
  }

  const dir = b.path.slice(0, b.path.lastIndexOf('/')), name = b.path.slice(b.path.lastIndexOf('/') + 1);
  const { data: objs } = await admin.storage.from(BUCKET).list(dir, { search: name, limit: 5 });
  const obj = objs?.find((o) => o.name === name);
  const size = Number((obj?.metadata as any)?.size ?? 0), mime = String((obj?.metadata as any)?.mimetype ?? '');
  if (!obj || !size) return NextResponse.json({ error: 'Upload not found. Please try again.' }, { status: 400 });
  if (!rule.allowedMime.includes(mime) || size > rule.maxBytes) {
    await admin.storage.from(BUCKET).remove([b.path]);
    return NextResponse.json({ error: 'File type or size is not allowed.' }, { status: 400 });
  }

  // Replace any earlier file of the same type
  const ownerCol = owner.application_id ? 'application_id' : 'transcript_id';
  const ownerId = (owner.application_id ?? owner.transcript_id)!;
  const { data: old } = await admin.from('application_documents').select('id,storage_path').eq(ownerCol, ownerId).eq('doc_type', b.doc_type);
  if (old?.length) {
    await admin.storage.from(BUCKET).remove(old.map((o) => o.storage_path));
    await admin.from('application_documents').delete().in('id', old.map((o) => o.id));
  }
  const { data: doc, error } = await admin.from('application_documents').insert({
    ...owner, doc_type: b.doc_type, storage_path: b.path, original_filename: (b.filename ?? name).slice(0, 120), mime_type: mime, size_bytes: size,
  }).select('id').single();
  if (error) return NextResponse.json({ error: 'Could not save the document.' }, { status: 500 });
  return NextResponse.json({ path: b.path, name: (b.filename ?? name).slice(0, 120), size, mime, doc_id: doc.id });
}
