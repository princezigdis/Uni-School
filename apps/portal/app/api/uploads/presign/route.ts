import { NextResponse } from 'next/server';
import type { FormSchema } from '@unigate/shared';
import { hasGrant } from '@/lib/session';
import { createAdminClient } from '@/lib/supabase/admin';
import { BUCKET, EDITABLE_APP, RECORD_RULE, buildPath, recordDocTypes, ruleFromField, schemaFileField } from '@/lib/uploads';
import { clientIp, rateLimit } from '@/lib/ratelimit';

export async function POST(req: Request) {
  const sb = createAdminClient();
  if (!rateLimit(`presign:${clientIp(req)}`, 40, 60_000)) return NextResponse.json({ error: 'Too many uploads. Wait a moment.' }, { status: 429 });
  const b = (await req.json().catch(() => null)) as { kind?: string; ref?: string; doc_type?: string; mime?: string; size?: number } | null;
  if (!b?.kind || !b.ref || !b.doc_type || !b.mime || typeof b.size !== 'number') return NextResponse.json({ error: 'Invalid request.' }, { status: 400 });

  const grant = await hasGrant(b.kind === 'application' ? 'a' : 'r', b.ref);
  if (!grant) return NextResponse.json({ error: 'Please log in again.' }, { status: 401 });
  let rule, category: string;
  if (b.kind === 'application') {
    const { data: app } = await sb.from('applications').select('status,edit_unlocked,program:programs(category)').eq('id', grant.id).maybeSingle();
    if (!app) return NextResponse.json({ error: 'Application not found.' }, { status: 404 });
    if (!EDITABLE_APP.includes(app.status) && !app.edit_unlocked) return NextResponse.json({ error: 'This application can no longer be changed.' }, { status: 409 });
    category = (app as any).program.category;
    const { data: schema } = await sb.from('form_schemas').select('steps_json').eq('program_category', category).maybeSingle();
    const field = schemaFileField(schema?.steps_json as FormSchema, b.doc_type);
    if (!field) return NextResponse.json({ error: 'Unknown document type.' }, { status: 400 });
    rule = ruleFromField(field);
  } else if (b.kind === 'record') {
    const { data: rec } = await sb.from('transcript_requests').select('status,service_code').eq('id', grant.id).maybeSingle();
    if (!rec) return NextResponse.json({ error: 'Request not found.' }, { status: 404 });
    if (!['awaiting_payment', 'verifying'].includes(rec.status)) return NextResponse.json({ error: 'This request can no longer be changed.' }, { status: 409 });
    if (!recordDocTypes(rec.service_code).includes(b.doc_type)) return NextResponse.json({ error: 'Unknown document type.' }, { status: 400 });
    rule = RECORD_RULE; category = 'RECORDS';
  } else return NextResponse.json({ error: 'Invalid request.' }, { status: 400 });

  if (!rule.allowedMime.includes(b.mime)) return NextResponse.json({ error: `File type not allowed. Use ${rule.allowedMime.map((m) => m.split('/')[1]).join(', ')}.` }, { status: 400 });
  if (b.size > rule.maxBytes) return NextResponse.json({ error: `File is larger than ${(rule.maxBytes / 1048576).toFixed(1)} MB.` }, { status: 400 });

  const path = buildPath(category, b.ref, b.doc_type, b.mime);
  const { data, error } = await createAdminClient().storage.from(BUCKET).createSignedUploadUrl(path);
  if (error || !data) return NextResponse.json({ error: 'Could not prepare the upload.' }, { status: 500 });
  return NextResponse.json({ path, token: data.token });
}
