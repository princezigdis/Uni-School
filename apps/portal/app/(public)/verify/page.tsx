import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { PageTitle } from '@unigate/ui';
export const metadata: Metadata = { title: 'Verify a receipt' };

export default function VerifyIndex() {
  async function go(fd: FormData) { 'use server'; const r = String(fd.get('ref') ?? '').trim(); if (r) redirect(`/verify/${encodeURIComponent(r.toUpperCase())}`); }
  return (
    <div className="mx-auto max-w-xl">
      <PageTitle title="Verify a receipt or photocard" subtitle="Type the reference printed on the document, or scan its QR code." />
      <form action={go} className="card space-y-3">
        <label className="label" htmlFor="v-ref">Reference</label>
        <input id="v-ref" name="ref" className="input ref" placeholder="APP-2026-000123, REC-2026-00045 or PAY-APP-…" required />
        <button className="btn-primary w-full">Verify</button>
      </form>
    </div>
  );
}
