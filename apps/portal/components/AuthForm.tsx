'use client';
import { useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { Alert } from '@unigate/ui';

type Mode = 'signin' | 'signup' | 'forgot';

export function AuthForm({ next }: { next: string }) {
  const [mode, setMode] = useState<Mode>('signin');
  const [email, setEmail] = useState(''); const [password, setPassword] = useState(''); const [phone, setPhone] = useState('');
  const [busy, setBusy] = useState(false); const [msg, setMsg] = useState<{ tone: 'danger' | 'success' | 'info'; text: string } | null>(null);
  useEffect(() => {
    try { const st = JSON.parse(localStorage.getItem('unigate:start') ?? 'null'); if (st?.email) { setEmail(st.email); setPhone(st.phone ?? ''); setMode('signup'); } } catch { /* ignore */ }
  }, []);
  const origin = typeof window !== 'undefined' ? window.location.origin : '';

  async function submit(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setMsg(null);
    const sb = createClient();
    try {
      if (mode === 'signin') {
        const { error } = await sb.auth.signInWithPassword({ email, password });
        if (error) throw error;
        window.location.assign(next);
      } else if (mode === 'signup') {
        if (password.length < 8) throw new Error('Password must be at least 8 characters.');
        const { data, error } = await sb.auth.signUp({ email, password, options: { data: { phone }, emailRedirectTo: `${origin}/auth/callback?next=${encodeURIComponent(next)}` } });
        if (error) throw error;
        if (data.session) window.location.assign(next);
        else setMsg({ tone: 'success', text: 'Account created. Check your email and tap the confirmation link to continue.' });
      } else {
        const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: `${origin}/auth/callback?next=/reset-password` });
        if (error) throw error;
        setMsg({ tone: 'success', text: 'If that email has an account, a reset link is on its way.' });
      }
    } catch (err: any) { setMsg({ tone: 'danger', text: err?.message ?? 'Something went wrong.' }); } finally { setBusy(false); }
  }
  async function magic() {
    if (!email) { setMsg({ tone: 'danger', text: 'Enter your email first.' }); return; }
    setBusy(true); setMsg(null);
    const { error } = await createClient().auth.signInWithOtp({ email, options: { emailRedirectTo: `${origin}/auth/callback?next=${encodeURIComponent(next)}` } });
    setBusy(false);
    setMsg(error ? { tone: 'danger', text: error.message } : { tone: 'success', text: 'Login link sent. Check your email.' });
  }
  return (
    <div className="mx-auto max-w-md">
      <div className="card space-y-4">
        <h1 className="font-heading text-[22px] font-bold">{mode === 'signin' ? 'Log in' : mode === 'signup' ? 'Create your account' : 'Reset password'}</h1>
        <form onSubmit={submit} className="space-y-3">
          <div><label className="label" htmlFor="a-email">Email address</label><input id="a-email" type="email" className="input" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></div>
          {mode === 'signup' && <div><label className="label" htmlFor="a-phone">Phone number</label><input id="a-phone" type="tel" className="input" autoComplete="tel" required value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="080…" /></div>}
          {mode !== 'forgot' && <div><label className="label" htmlFor="a-pw">Password</label><input id="a-pw" type="password" className="input" autoComplete={mode === 'signin' ? 'current-password' : 'new-password'} required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} /></div>}
          <button className="btn-primary w-full" disabled={busy}>{busy ? 'Please wait…' : mode === 'signin' ? 'Log in' : mode === 'signup' ? 'Create account' : 'Send reset link'}</button>
        </form>
        {msg && <Alert tone={msg.tone}>{msg.text}</Alert>}
        {mode === 'signin' && <button type="button" className="btn-outline w-full" onClick={magic} disabled={busy}>Email me a login link instead</button>}
        <div className="flex flex-wrap justify-between gap-2 text-sm">
          {mode !== 'signin' && <button className="font-semibold text-primary underline" onClick={() => setMode('signin')}>Back to log in</button>}
          {mode === 'signin' && <button className="font-semibold text-primary underline" onClick={() => setMode('signup')}>New here? Create account</button>}
          {mode === 'signin' && <button className="text-muted underline" onClick={() => setMode('forgot')}>Forgot password?</button>}
        </div>
      </div>
    </div>
  );
}
