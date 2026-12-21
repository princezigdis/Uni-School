'use client';
import { useState } from 'react';
import { openCheckout } from '@/lib/checkout';
import Link from 'next/link';
import { Alert } from '@unigate/ui';
import { formatNaira } from '@unigate/shared';

export function ConfirmPay({ refNo, title, holder, price, isNew }: { refNo: string; title: string; holder: string; price: { base: number; fee: number; total: number } | null; isNew: boolean }) {
  const [busy, setBusy] = useState(false); const [msg, setMsg] = useState(''); const [copied, setCopied] = useState(false);
  async function copy() {
    try { await navigator.clipboard.writeText(refNo); } catch {
      const t = document.createElement('textarea'); t.value = refNo; document.body.appendChild(t); t.select(); document.execCommand('copy'); t.remove();
    }
    setCopied(true); setTimeout(() => setCopied(false), 2000);
  }
  async function pay() {
    setBusy(true); setMsg('');
    try {
      const r = await fetch('/api/payments/by-ref', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ref: refNo }) });
      const j = await r.json(); if (!r.ok) throw new Error(j.error ?? 'Could not start the payment.');
      await openCheckout(j);
    } catch (e: any) { setMsg(e.message ?? 'Something went wrong.'); setBusy(false); }
  }
  return (
    <div className="mx-auto max-w-md space-y-3 rounded-[20px] bg-white p-4 shadow-lg sm:p-5">
      {isNew && <Alert tone="success"><strong>Your application has been started.</strong> Make sure you save your reference number.</Alert>}
      <div className="rounded-ctl bg-canvas p-3 text-center"><p className="text-[12px] text-muted">Reference number</p><p className="ref text-[26px] font-bold tracking-widest">{refNo}</p>
        <button type="button" onClick={copy} className="btn-outline btn-sm mt-2 !min-h-[34px]">{copied ? 'Copied ✓' : 'Copy reference number'}</button></div>
      <dl className="space-y-1 text-[14px]">
        <div className="flex justify-between gap-3"><dt className="text-muted">Name</dt><dd className="font-medium">{holder}</dd></div>
        <div className="flex justify-between gap-3"><dt className="text-muted">Programme</dt><dd className="text-right font-medium">{title}</dd></div>
      </dl>
      {price && (
        <div className="rounded-ctl border border-line p-3 text-[14px]">
          <div className="flex justify-between"><span>Application fee</span><span>{formatNaira(price.base)}</span></div>
          {price.fee > 0 && <div className="flex justify-between text-muted"><span>Payment processing fee</span><span>{formatNaira(price.fee)}</span></div>}
          <div className="mt-1 flex justify-between border-t border-line pt-1 font-semibold"><span>Total</span><span>{formatNaira(price.total)}</span></div>
        </div>)}
      {msg && <Alert tone="danger">{msg}</Alert>}
      <button className="btn-primary w-full text-[15px]" onClick={pay} disabled={busy}>{busy ? 'Please wait…' : 'Confirm and pay'}</button>
      <p className="text-center text-[13px] text-muted">You can also pay later from <Link href="/pay" className="font-semibold text-primary underline">Pay application fees</Link> with this number.</p>
    </div>
  );
}
