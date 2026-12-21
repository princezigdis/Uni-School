'use client';
import { useState } from 'react';
import { openCheckout } from '@/lib/checkout';

export function PayButton({ kind, refNo, target, label, variant = 'btn-accent', onError }: { kind: 'application' | 'transcript' | 'edit' | 'slip' | 'receipt'; refNo: string; target?: string; label: string; variant?: string; onError?: (m: string) => void }) {
  const [busy, setBusy] = useState(false); const [err, setErr] = useState('');
  async function go() {
    setBusy(true); setErr('');
    try {
      const r = await fetch('/api/payments/initialize', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ kind, ref: refNo, target }) });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error ?? 'Could not start payment.');
      await openCheckout(j);
    } catch (e: any) { setErr(e.message); onError?.(e.message); setBusy(false); }
  }
  return (<div><button className={variant} onClick={go} disabled={busy}>{busy ? 'Please wait…' : label}</button>{err && <p className="field-error">{err}</p>}</div>);
}
