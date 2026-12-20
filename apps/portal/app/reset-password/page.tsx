'use client';
import { useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { Alert } from '@unigate/ui';

export default function ResetPassword() {
  const [pw, setPw] = useState(''); const [msg, setMsg] = useState<{ tone: 'danger' | 'success'; text: string } | null>(null);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (pw.length < 8) { setMsg({ tone: 'danger', text: 'Password must be at least 8 characters.' }); return; }
    const { error } = await createClient().auth.updateUser({ password: pw });
    if (error) setMsg({ tone: 'danger', text: error.message }); else { setMsg({ tone: 'success', text: 'Password updated.' }); setTimeout(() => window.location.assign('/dashboard'), 800); }
  }
  return (
    <form onSubmit={submit} className="card mx-auto max-w-md space-y-3">
      <h1 className="font-heading text-[22px] font-bold">Choose a new password</h1>
      <div><label className="label" htmlFor="np">New password</label><input id="np" type="password" className="input" minLength={8} required autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} /></div>
      <button className="btn-primary w-full">Update password</button>
      {msg && <Alert tone={msg.tone}>{msg.text}</Alert>}
    </form>
  );
}
