'use client';
import { Suspense, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { Alert } from '@unigate/ui';

function Form() {
  const params = useSearchParams();
  const [email, setEmail] = useState(''); const [pw, setPw] = useState(''); const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(params.get('error') === 'not_staff' ? 'This account is not an active staff account.' : '');
  async function submit(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setErr('');
    const { error } = await createClient().auth.signInWithPassword({ email, password: pw });
    if (error) { setErr('Invalid email or password.'); setBusy(false); return; }
    window.location.assign('/dashboard');
  }
  return (
    <div className="mx-auto mt-16 max-w-sm px-4">
      <form onSubmit={submit} className="card space-y-4">
        <div><h1 className="font-heading text-xl font-bold text-primary">Staff sign in</h1><p className="text-sm text-muted">Admin Command Center</p></div>
        <div><label className="label" htmlFor="e">Email</label><input id="e" type="email" className="input" required autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} /></div>
        <div><label className="label" htmlFor="p">Password</label><input id="p" type="password" className="input" required autoComplete="current-password" value={pw} onChange={(e) => setPw(e.target.value)} /></div>
        {err && <Alert tone="danger">{err}</Alert>}
        <button className="btn-primary w-full" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
      </form>
    </div>
  );
}
export default function Login() { return <Suspense><Form /></Suspense>; }
