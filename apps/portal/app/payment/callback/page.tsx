'use client';
import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Alert, Spinner } from '@unigate/ui';

function Poller() {
  const reference = useSearchParams().get('reference') ?? '';
  const [state, setState] = useState<'pending' | 'success' | 'failed' | 'abandoned' | 'timeout'>('pending');
  const [next, setNext] = useState('/continue');
  const [refNo, setRefNo] = useState('');
  useEffect(() => {
    if (!reference) return;
    let stop = false, tries = 0;
    const tick = async () => {
      if (stop) return;
      tries++;
      try {
        const r = await fetch(`/api/payments/verify/${encodeURIComponent(reference)}`, { cache: 'no-store' });
        const j = await r.json();
        if (j.status === 'success') { if (j.next) setNext(j.next); if (j.ref) setRefNo(j.ref); return setState('success'); }
        if (j.status === 'failed' || j.status === 'abandoned' || j.status === 'reversed') return setState(j.status === 'reversed' ? 'failed' : j.status);
      } catch { /* keep trying */ }
      if (tries >= 40) return setState('timeout');
      setTimeout(tick, 3000);
    };
    tick();
    return () => { stop = true; };
  }, [reference]);

  return (
    <div className="card mx-auto max-w-md space-y-4 text-center">
      {state === 'pending' && (<><Spinner label="Confirming" /><h1 className="font-heading text-xl font-bold">Confirming your payment…</h1><p className="text-sm text-muted">Please do not close this page. This usually takes a few seconds.</p></>)}
      {state === 'success' && (<><Alert tone="success"><strong>Payment confirmed.</strong> Thank you!</Alert>{refNo && (<div className="rounded-ctl bg-canvas p-3"><p className="text-xs text-muted">Your reference number</p><p className="ref text-2xl font-bold tracking-wider">{refNo}</p><p className="mt-1 text-xs text-muted">Write it down. You need it, with your surname, to continue your application. We also emailed it to you.</p></div>)}<Link href={next} className="btn-primary w-full">{next.startsWith('/apply/') ? 'Continue to the application form' : 'Continue'}</Link></>)}
      {(state === 'failed' || state === 'abandoned') && (<><Alert tone="danger">The payment was {state === 'abandoned' ? 'not completed' : 'unsuccessful'}. You have not been charged.</Alert><Link href="/apply" className="btn-primary w-full">Try again</Link></>)}
      {state === 'timeout' && (<><Alert tone="warning">We have not received confirmation yet. If money left your account it will be confirmed automatically, so use Continue application shortly with the reference we email you.</Alert><p className="ref text-sm">Reference: {reference}</p><Link href="/continue" className="btn-outline w-full">Continue application</Link></>)}
    </div>
  );
}
export default function PaymentCallback() { return <Suspense><Poller /></Suspense>; }
