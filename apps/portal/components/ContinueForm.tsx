'use client';
import { useState } from 'react';
import Link from 'next/link';
import { Alert } from '@unigate/ui';

export function ContinueForm() {
  const [ref, setRef] = useState(''); const [surname, setSurname] = useState('');
  const [busy, setBusy] = useState(false); const [err, setErr] = useState('');
  async function go(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setErr('');
    const r = await fetch('/api/session', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ref, surname }) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { setErr(j.error ?? 'Could not log in.'); setBusy(false); return; }
    window.location.assign(j.next);
  }
  const lab = 'mb-1 block text-[14px] font-medium text-black';
  return (
    <form onSubmit={go} className="mx-auto max-w-md space-y-3 rounded-[20px] bg-white p-4 shadow-lg sm:p-5">
      <h1 className="font-heading text-[18px] font-bold leading-tight">Continue application</h1>
      <p className="text-[14px]">Enter your reference number and surname. If the application fee is not paid yet, you will be taken to pay it first.</p>
      <div><label className={lab} htmlFor="ref">Reference number</label>
        <input id="ref" className="input" inputMode="numeric" autoComplete="off" value={ref} onChange={(e) => setRef(e.target.value)} required /></div>
      <div><label className={lab} htmlFor="sn">Surname</label>
        <input id="sn" className="input" autoComplete="family-name" value={surname} onChange={(e) => setSurname(e.target.value)} required /></div>
      {err && <Alert tone="danger">{err}</Alert>}
      <button className="btn-primary w-full text-[15px]" disabled={busy}>{busy ? 'Please wait…' : 'Log in'}</button>
      <p className="text-center text-[13px] text-muted">No reference yet? <Link href="/apply" className="font-semibold text-primary underline">Start a new application</Link></p>
    </form>
  );
}
