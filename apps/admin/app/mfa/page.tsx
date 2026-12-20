'use client';
import { useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { Alert } from '@unigate/ui';

export default function Mfa() {
  const [factorId, setFactorId] = useState(''); const [code, setCode] = useState(''); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  useEffect(() => { createClient().auth.mfa.listFactors().then(({ data }) => { const f = data?.totp.find((x) => x.status === 'verified'); if (f) setFactorId(f.id); else window.location.assign('/security'); }); }, []);
  async function verify(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setErr('');
    const sb = createClient();
    const { data: ch, error: e1 } = await sb.auth.mfa.challenge({ factorId });
    if (e1) { setErr(e1.message); setBusy(false); return; }
    const { error: e2 } = await sb.auth.mfa.verify({ factorId, challengeId: ch.id, code });
    if (e2) { setErr('Incorrect code. Try the latest code from your authenticator app.'); setBusy(false); return; }
    window.location.assign('/dashboard');
  }
  return (
    <div className="mx-auto mt-16 max-w-sm px-4"><form onSubmit={verify} className="card space-y-4">
      <div><h1 className="font-heading text-xl font-bold text-primary">Two-factor check</h1><p className="text-sm text-muted">Enter the 6-digit code from your authenticator app.</p></div>
      <input className="input text-center text-xl tracking-[0.4em]" inputMode="numeric" autoComplete="one-time-code" maxLength={6} pattern="[0-9]{6}" required autoFocus value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} aria-label="6-digit code" />
      {err && <Alert tone="danger">{err}</Alert>}
      <button className="btn-primary w-full" disabled={busy || code.length !== 6 || !factorId}>{busy ? 'Checking…' : 'Verify'}</button>
    </form></div>
  );
}
