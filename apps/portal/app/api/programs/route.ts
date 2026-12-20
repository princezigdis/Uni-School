import { NextResponse } from 'next/server';
import { getCatalog } from '@/lib/config';

export async function GET(req: Request) {
  const { programs } = await getCatalog();
  const q = new URL(req.url).searchParams;
  const cat = q.get('category'), search = q.get('q')?.toLowerCase();
  const out = programs.filter((p) => p.is_active && (!cat || p.category === cat) && (!search || `${p.title} ${p.department}`.toLowerCase().includes(search)))
    .map((p) => ({ code: p.code, slug: p.slug, title: p.title, category: p.category, faculty: p.faculty, department: p.department, study_modes: p.study_modes, fee_naira: p.fee?.amount_naira ?? null, requirements: p.requirements_json }));
  return NextResponse.json({ programs: out });
}
