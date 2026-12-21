'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Alert } from '@unigate/ui';

export function ResubmitButton({ refNo }: { refNo: string }) {
  const router = useRouter(); const [busy, setBusy] = useState(false); const [err, setErr] = useState('');
  async function go() {
    setBusy(true); setErr('');
    const r = await fetch(`/api/applications/${refNo}/resubmit`, { method: 'POST' }); const j = await r.json();
    setBusy(false); if (!r.ok) setErr(j.error ?? 'Could not resubmit.'); else router.refresh();
  }
  return (<div className="space-y-2"><button className="btn-primary" onClick={go} disabled={busy}>{busy ? 'Submitting…' : 'Resubmit for review'}</button>{err && <Alert tone="danger">{err}</Alert>}</div>);
}
export function PrintButton() { return <button className="btn-primary print:hidden" onClick={() => window.print()}>Print / Save as PDF</button>; }

export function LogoutButton() {
  async function out() { await fetch('/api/session', { method: 'DELETE' }); window.location.assign('/'); }
  return <button className="btn-ghost btn-sm print:hidden" onClick={out}>Log out</button>;
}
