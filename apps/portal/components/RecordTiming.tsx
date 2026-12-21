'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Alert } from '@unigate/ui';

const OPTIONS = [
  { value: 'normal', label: 'Normal: I am not in a hurry' },
  { value: 'urgent', label: 'Urgent: I need it soon' },
  { value: 'very_urgent', label: 'Very urgent: I need it as soon as possible' },
];

export function RecordTiming({ refNo, urgency, neededBy }: { refNo: string; urgency?: string; neededBy?: string }) {
  const router = useRouter();
  const [u, setU] = useState(urgency ?? ''); const [d, setD] = useState(neededBy ?? '');
  const [busy, setBusy] = useState(false); const [err, setErr] = useState(''); const [saved, setSaved] = useState(!!urgency && !!neededBy);
  const today = new Date().toISOString().slice(0, 10);
  async function save(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setErr('');
    const r = await fetch(`/api/records/${encodeURIComponent(refNo)}/timing`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ urgency: u, needed_by: d }) });
    const j = await r.json().catch(() => ({})); setBusy(false);
    if (!r.ok) return setErr(j.error ?? 'Could not save.');
    setSaved(true); router.refresh();
  }
  return (
    <form onSubmit={save} className="card space-y-4">
      <div><h2 className="font-heading text-lg font-semibold">When do you need it?</h2>
        <p className="mt-1 text-sm text-muted">Tell us how urgent your request is and the latest date by which you need it. We will do our best to meet it.</p></div>
      <div><label className="label" htmlFor="urg">How urgent is your request?</label>
        <select id="urg" className="input" required value={u} onChange={(e) => { setU(e.target.value); setSaved(false); }}>
          <option value="" disabled>Select an option</option>
          {OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select></div>
      <div><label className="label" htmlFor="nb">The latest date you need it</label>
        <input id="nb" type="date" className="input" required min={today} value={d} onChange={(e) => { setD(e.target.value); setSaved(false); }} /></div>
      {err && <Alert tone="danger">{err}</Alert>}
      {saved ? <Alert tone="success">Saved. You can now upload your documents and pay.</Alert> : <button className="btn-primary w-full" disabled={busy || !u || !d}>{busy ? 'Saving…' : 'Save'}</button>}
    </form>
  );
}
