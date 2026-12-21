'use client';
import { useEffect, useRef, useState } from 'react';
import { Alert } from '@unigate/ui';
import { formatNaira } from '@unigate/shared';
import { START_KEY } from './StartApplication';

interface Props { slug: string; programTitle: string; ref0: string | null; price: { base: number; fee: number; total: number } | null; autostart: boolean; email: string }

/** Step right after the Start form: create the application and go straight to Paystack. */
export function PayFirst({ slug, programTitle, ref0, price, autostart, email }: Props) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const started = useRef(false);

  async function begin() {
    setBusy(true); setMsg('');
    try {
      let ref = ref0;
      if (!ref) {
        let start: Record<string, string> | undefined;
        try { const raw = JSON.parse(localStorage.getItem(START_KEY) ?? 'null'); if (raw?.slug === slug) start = raw; } catch { /* ignore */ }
        const r = await fetch('/api/applications', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ slug, start }) });
        const j = await r.json(); if (!r.ok) throw new Error(j.error ?? 'Could not start your application.');
        ref = j.ref as string;
      }
      const p = await fetch('/api/payments/initialize', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ kind: 'application', ref }) });
      const pj = await p.json(); if (!p.ok) throw new Error(pj.error ?? 'Could not start the payment.');
      try { localStorage.removeItem(START_KEY); } catch { /* ignore */ }
      window.location.assign(pj.authorization_url);
    } catch (e: any) { setMsg(e.message ?? 'Something went wrong.'); setBusy(false); }
  }

  useEffect(() => { if (autostart && !started.current) { started.current = true; void begin(); } }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="mx-auto max-w-md space-y-4 rounded-[20px] bg-white p-5 shadow-lg">
      <h1 className="font-heading text-[18px] font-bold">Pay application fee</h1>
      <p className="text-[14px]">{programTitle}</p>
      <div className="rounded-ctl bg-canvas p-3 text-[14px]">
        <p className="text-xs text-muted">Receipt will be sent to</p><p className="font-medium">{email}</p>
      </div>
      {price && (
        <div className="rounded-ctl border border-line p-3 text-[14px]">
          <div className="flex justify-between"><span>Application fee</span><span>{formatNaira(price.base)}</span></div>
          {price.fee > 0 && <div className="flex justify-between text-muted"><span>Payment processing fee</span><span>{formatNaira(price.fee)}</span></div>}
          <div className="mt-1 flex justify-between border-t border-line pt-1 font-semibold"><span>Total</span><span>{formatNaira(price.total)}</span></div>
        </div>)}
      <p className="text-[13px] text-muted">After payment you will fill in the full application form and upload your documents.</p>
      {busy && !msg && <Alert tone="info">Taking you to Paystack…</Alert>}
      {msg && <Alert tone="danger">{msg}</Alert>}
      <button className="btn-primary w-full text-[15px]" onClick={begin} disabled={busy}>{busy ? 'Please wait…' : price ? `Pay ${formatNaira(price.total)} with Paystack` : 'Pay with Paystack'}</button>
    </div>
  );
}
