'use client';
import { useState } from 'react';
import { APPLICATION_STATUS_LABEL, PIPELINE, RECORD_PIPELINE, RECORD_STATUS_LABEL, formatKobo } from '@unigate/shared';
import { Pipeline, StatusBadge, Alert } from '@unigate/ui';

export function TrackForm() {
  const [ref, setRef] = useState(''); const [surname, setSurname] = useState('');
  const [busy, setBusy] = useState(false); const [err, setErr] = useState(''); const [rec, setRec] = useState<any>(null);
  async function submit(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setErr(''); setRec(null);
    try {
      const r = await fetch(`/api/track?ref=${encodeURIComponent(ref)}&surname=${encodeURIComponent(surname)}`);
      const j = await r.json();
      if (!r.ok) setErr(j.error ?? 'Lookup failed.'); else setRec(j);
    } catch { setErr('Network problem. Please try again.'); } finally { setBusy(false); }
  }
  return (
    <div className="mx-auto max-w-xl space-y-4">
      <form onSubmit={submit} className="card space-y-3">
        <div><label className="label" htmlFor="t-ref">Application or record reference</label>
          <input id="t-ref" className="input ref" placeholder="APP-2026-000123 or REC-2026-00045" value={ref} onChange={(e) => setRef(e.target.value)} required /></div>
        <div><label className="label" htmlFor="t-sur">Surname</label>
          <input id="t-sur" className="input" value={surname} onChange={(e) => setSurname(e.target.value)} required autoComplete="family-name" /></div>
        <button className="btn-primary w-full" disabled={busy}>{busy ? 'Checking…' : 'Check status'}</button>
      </form>
      {err && <Alert tone="danger">{err}</Alert>}
      {rec && (
        <div className="card space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2"><p className="ref font-semibold">{rec.ref}</p>
            <StatusBadge status={rec.status} label={(rec.kind === 'application' ? APPLICATION_STATUS_LABEL : RECORD_STATUS_LABEL)[rec.status]} /></div>
          <p className="font-medium capitalize">{rec.title.toLowerCase()}</p>
          <p className="text-sm text-muted">Holder: {rec.holder} · {rec.paid ? 'Paid' : 'Payment pending'}</p>
          {rec.kind === 'application'
            ? <Pipeline steps={PIPELINE} current={rec.status === 'action_required' ? 'under_review' : rec.status} labels={APPLICATION_STATUS_LABEL} />
            : <Pipeline steps={RECORD_PIPELINE} current={rec.status} labels={RECORD_STATUS_LABEL} />}
          {rec.tracking_number && (
            <Alert tone="info">Courier: <strong>{rec.courier || 'Courier'}</strong> · Tracking number <span className="ref">{rec.tracking_number}</span>
              {rec.tracking_url && <> · <a className="font-semibold underline" href={rec.tracking_url} target="_blank" rel="noopener noreferrer">Track parcel</a></>}</Alert>
          )}
          {rec.has_pdf && <Alert tone="success">Your PDF is ready. Log in and open it from your dashboard.</Alert>}
          {rec.amount_kobo && <p className="text-sm">Amount: {formatKobo(rec.amount_kobo)}</p>}
        </div>
      )}
    </div>
  );
}
