import JSZip from 'jszip';
import { NextResponse } from 'next/server';
import { toCsv, safeFileName } from '@unigate/shared';
import { requireArea } from '@/lib/session';
import { createAdminClient } from '@/lib/supabase/admin';
import { audit } from '@/lib/audit';

export const runtime = 'nodejs';
const MAX_ROWS = 5000, MAX_ZIP = 200;

export async function GET(req: Request) {
  const staff = await requireArea('applications');
  const sp = new URL(req.url).searchParams;
  const q = (sp.get('q') ?? '').replace(/[,()%*\\]/g, ' ').trim();
  const admin = createAdminClient();
  let query = admin.from('applications').select('id,ref_number,status,payment_status,submitted_at,form_data,program:programs!inner(title,category,faculty,department)').order('created_at', { ascending: false }).limit(MAX_ROWS);
  for (const [param, col] of [['status', 'status'], ['payment', 'payment_status']] as const) if (sp.get(param)) query = query.eq(col, sp.get(param)!);
  if (sp.get('category')) query = query.eq('program.category', sp.get('category')!);
  if (sp.get('faculty')) query = query.eq('program.faculty', sp.get('faculty')!);
  if (q) query = query.or(`ref_number.ilike.%${q}%,surname_norm.ilike.%${q.toLowerCase()}%,form_data->>first_name.ilike.%${q}%,form_data->>jamb_reg_no.ilike.%${q}%,form_data->>phone.ilike.%${q}%`);
  const { data } = await query;
  const rows = (data ?? []) as any[];
  await audit(staff, `applications.export.${sp.get('format') ?? 'csv'}`, 'applications', null, null, { count: rows.length, filters: Object.fromEntries(sp) });

  if (sp.get('format') === 'zip') {
    const all = sp.get('docs') === 'all';
    const zip = new JSZip();
    let added = 0;
    for (const a of rows.slice(0, MAX_ZIP)) {
      const { data: docs } = await admin.from('application_documents').select('doc_type,storage_path').eq('application_id', a.id);
      for (const d of (docs ?? []).filter((x) => all || x.doc_type === 'passport')) {
        const { data: blob } = await admin.storage.from('unigate-documents-private').download(d.storage_path);
        if (!blob) continue;
        const ext = d.storage_path.split('.').pop();
        zip.file(`${safeFileName(`${a.ref_number}_${a.form_data?.surname ?? ''}`)}/${d.doc_type}.${ext}`, Buffer.from(await blob.arrayBuffer()));
        added++;
      }
    }
    if (!added) return NextResponse.json({ error: 'No documents found for these filters.' }, { status: 404 });
    const buf = await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
    return new NextResponse(new Uint8Array(buf), { headers: { 'Content-Type': 'application/zip', 'Content-Disposition': `attachment; filename="documents-${new Date().toISOString().slice(0, 10)}.zip"` } });
  }

  const csv = toCsv(rows.map((a) => ({
    reference: a.ref_number, surname: a.form_data?.surname, first_name: a.form_data?.first_name, middle_name: a.form_data?.middle_name, gender: a.form_data?.gender,
    dob: a.form_data?.dob, state_of_origin: a.form_data?.state_of_origin, phone: a.form_data?.phone, jamb_reg_no: a.form_data?.jamb_reg_no, jamb_score: a.form_data?.jamb_score,
    programme: a.program?.title, category: a.program?.category, faculty: a.program?.faculty, department: a.program?.department,
    status: a.status, payment_status: a.payment_status, submitted_at: a.submitted_at,
  })));
  return new NextResponse(csv, { headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="applications-${new Date().toISOString().slice(0, 10)}.csv"` } });
}
