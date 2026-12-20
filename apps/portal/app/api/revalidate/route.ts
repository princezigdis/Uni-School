import { revalidateTag } from 'next/cache';
import { NextResponse } from 'next/server';
import crypto from 'node:crypto';

/** Called by the admin app after branding / fee / banner / programme changes so the portal updates instantly. */
export async function POST(req: Request) {
  const expected = process.env.REVALIDATE_SECRET;
  const given = req.headers.get('x-revalidate-secret') ?? '';
  const ok = !!expected && given.length === expected.length && crypto.timingSafeEqual(Buffer.from(given), Buffer.from(expected));
  if (!ok) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  revalidateTag('site-config'); revalidateTag('catalog');
  return NextResponse.json({ revalidated: true });
}
