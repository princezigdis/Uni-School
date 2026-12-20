'use client';
import { useState } from 'react';
import { Alert } from '@unigate/ui';

export function RefereeForm({ token }: { token: string }) {
  const [f, setF] = useState({ relationship: '', years_known: '', rating: '', recommend: true, comments: '' });
  const [msg, setMsg] = useState<{ tone: 'danger' | 'success'; text: string } | null>(null); const [busy, setBusy] = useState(false);
  async function submit(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setMsg(null);
    const r = await fetch(`/api/referee/${token}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(f) }); const j = await r.json();
    setBusy(false); setMsg(r.ok ? { tone: 'success', text: 'Thank you. Your reference has been submitted.' } : { tone: 'danger', text: j.error });
  }
  if (msg?.tone === 'success') return <Alert tone="success">{msg.text}</Alert>;
  return (
    <form onSubmit={submit} className="card space-y-3">
      <div><label className="label" htmlFor="r1">How do you know the applicant?</label><input id="r1" className="input" required value={f.relationship} onChange={(e) => setF({ ...f, relationship: e.target.value })} /></div>
      <div><label className="label" htmlFor="r2">Years known</label><input id="r2" type="number" min={0} className="input" value={f.years_known} onChange={(e) => setF({ ...f, years_known: e.target.value })} /></div>
      <div><label className="label" htmlFor="r3">Overall academic ability</label><select id="r3" className="input" required value={f.rating} onChange={(e) => setF({ ...f, rating: e.target.value })}><option value="">Select…</option>{['Outstanding', 'Very good', 'Good', 'Average', 'Below average'].map((x) => <option key={x}>{x}</option>)}</select></div>
      <div><label className="label" htmlFor="r4">Comments</label><textarea id="r4" rows={5} className="input" required minLength={20} value={f.comments} onChange={(e) => setF({ ...f, comments: e.target.value })} /></div>
      <label className="flex min-h-[44px] items-center gap-2 text-sm"><input type="checkbox" checked={f.recommend} onChange={(e) => setF({ ...f, recommend: e.target.checked })} /> I recommend this applicant for admission</label>
      {msg && <Alert tone="danger">{msg.text}</Alert>}
      <button className="btn-primary w-full" disabled={busy}>{busy ? 'Submitting…' : 'Submit reference'}</button>
    </form>
  );
}
