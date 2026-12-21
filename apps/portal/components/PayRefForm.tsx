'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Alert } from '@unigate/ui';

export function PayRefForm() {
  const router = useRouter(); const [ref, setRef] = useState(''); const [err, setErr] = useState('');
  function go(e: React.FormEvent) {
    e.preventDefault();
    const r = ref.replace(/\s+/g, '');
    if (!/^\d{10}$/.test(r)) { setErr('Enter your 10-digit reference number.'); return; }
    router.push(`/pay/${r}`);
  }
  return (
    <form onSubmit={go} className="mx-auto max-w-md space-y-3 rounded-[20px] bg-white p-4 shadow-lg sm:p-5">
      <h1 className="font-heading text-[18px] font-bold leading-tight">Pay application fee online</h1>
      <p className="text-[14px]">Enter your reference number to continue</p>
      <div><label className="mb-1 block text-[14px] font-medium text-black" htmlFor="pr">Reference number</label>
        <input id="pr" className="input" inputMode="numeric" autoComplete="off" value={ref} onChange={(e) => { setRef(e.target.value); setErr(''); }} /></div>
      {err && <Alert tone="danger">{err}</Alert>}
      <button className="btn-primary w-full text-[15px]">Continue</button>
    </form>
  );
}
