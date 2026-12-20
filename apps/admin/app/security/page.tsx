'use client';
import { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { Alert } from '@unigate/ui';

function Security() {
  const required = useSearchParams().get('required');
  const [factors, setFactors] = useState<{ id: string; status: string }[]>([]);
  const [enroll, setEnroll] = useState<{ id: string; qr: string; secret: string } | null>(null);
  const [code, setCode] = useState(''); const [msg, setMsg] = useState<{ tone: 'danger' | 'success'; text: string } | null>(null);
  const load = () => createClient().auth.mfa.listFactors().then(({ data }) => setFactors((data?.totp ?? []).map((f) => ({ id: f.id, status: f.status }))));
  useEffect(() => { void load(); }, []);
  const verified = factors.some((f) => f.status === 'verified');

  async function start() {
    const sb = createClient();
    // clear half-finished enrolments first
    for (const f of factors.filter((x) => x.status !== 'verified')) await sb.auth.mfa.unenroll({ factorId: f.id });
    const { data, error } = await sb.auth.mfa.enroll({ factorType: 'totp', friendlyName: `Admin ${Date.now()}` });
    if (error) return setMsg({ tone: 'danger', text: error.message });
    setEnroll({ id: data.id, qr: data.totp.qr_code, secret: data.totp.secret });
  }
  async function confirm(e: React.FormEvent) {
    e.preventDefault(); if (!enroll) return;
    const sb = createClient();
    const { data: ch, error: e1 } = await sb.auth.mfa.challenge({ factorId: enroll.id });
    if (e1) return setMsg({ tone: 'danger', text: e1.message });
    const { error } = await sb.auth.mfa.verify({ factorId: enroll.id, challengeId: ch.id, code });
    if (error) return setMsg({ tone: 'danger', text: 'Incorrect code. Try again.' });
    setMsg({ tone: 'success', text: 'Two-factor authentication is on.' }); setEnroll(null); await load();
    setTimeout(() => window.location.assign('/dashboard'), 900);
  }
  return (
    <div className="mx-auto mt-12 max-w-md px-4 space-y-4">
      <div className="card space-y-3">
        <h1 className="font-heading text-xl font-bold text-primary">Account security</h1>
        {required && !verified && <Alert tone="warning">Two-factor authentication is required for staff. Set it up to continue.</Alert>}
        <p className="text-sm">Status: <strong>{verified ? 'Two-factor is ON' : 'Two-factor is OFF'}</strong></p>
        {!verified && !enroll && <button className="btn-primary" onClick={start}>Set up authenticator app</button>}
        {enroll && (
          <form onSubmit={confirm} className="space-y-3">
            <p className="text-sm">Scan this QR code with Google Authenticator, Microsoft Authenticator or Authy, then enter the 6-digit code.</p>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={enroll.qr} alt="Authenticator QR code" className="mx-auto h-44 w-44" />
            <p className="break-all text-center text-xs text-muted">Can't scan? Enter this key: <span className="ref">{enroll.secret}</span></p>
            <input className="input text-center text-xl tracking-[0.4em]" inputMode="numeric" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} aria-label="6-digit code" />
            <button className="btn-primary w-full" disabled={code.length !== 6}>Turn on two-factor</button>
          </form>
        )}
        {msg && <Alert tone={msg.tone}>{msg.text}</Alert>}
        <a href="/dashboard" className="text-sm text-primary underline">Back to dashboard</a>
      </div>
    </div>
  );
}
export default function Page() { return <Suspense><Security /></Suspense>; }
