'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Alert } from '@unigate/ui';
import type { RecordService } from '@unigate/shared';

export function RecordForm({ service, unit, perUnit }: { service: RecordService; unit: number; perUnit: boolean }) {
  const router = useRouter();
  const [f, setF] = useState<Record<string, any>>({ service_code: service.code, delivery_method: service.delivery[0].value, quantity: 1, name_changed: false, phone_is_whatsapp: false });
  const [busy, setBusy] = useState(false); const [err, setErr] = useState('');
  const d = service.delivery.find((x) => x.value === f.delivery_method)!;
  const set = (k: string, v: any) => setF((x) => ({ ...x, [k]: v }));
  const text = (k: string, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <div><label className="label" htmlFor={k}>{label}</label><input id={k} className="input" value={f[k] ?? ''} onChange={(e) => set(k, e.target.value)} {...props} /></div>
  );
  async function submit(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setErr('');
    const r = await fetch('/api/records/request', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(f) });
    const j = await r.json(); setBusy(false);
    if (!r.ok) setErr(j.error ?? 'Could not create your request.'); else router.push(`/dashboard/records/${j.ref}`);
  }
  return (
    <form onSubmit={submit} className="card space-y-4">
      <h2 className="font-heading text-lg font-semibold">Alumni details</h2>
      {text('matric_number', 'Matriculation number', { required: true })}
      {text('full_name', 'Full name at graduation (surname first)', { required: true, autoComplete: 'name' })}
      {text('contact_email', 'Your email (receipt and updates)', { type: 'email', required: true, autoComplete: 'email' })}
      {text('contact_phone', 'Your phone number', { type: 'tel', inputMode: 'tel', required: true, autoComplete: 'tel', placeholder: '0801 234 5678' })}
      <label className="flex min-h-[44px] items-center gap-2 text-sm"><input type="checkbox" checked={f.phone_is_whatsapp} onChange={(e) => set('phone_is_whatsapp', e.target.checked)} /> This is my WhatsApp number (optional)</label>
      <label className="flex min-h-[44px] items-center gap-2 text-sm"><input type="checkbox" checked={f.name_changed} onChange={(e) => set('name_changed', e.target.checked)} /> My name has changed since graduation (affidavit needed)</label>
      <div className="grid gap-3 sm:grid-cols-2">
        {text('graduation_year', 'Graduation year', { type: 'number', required: true, min: 1960, max: new Date().getFullYear() + 1 })}
        {text('programme', 'Programme studied', { required: true })}
        {text('faculty', 'Faculty')}{text('department', 'Department')}
      </div>
      <h2 className="pt-2 font-heading text-lg font-semibold">Delivery</h2>
      <div><label className="label" htmlFor="dm">Delivery method</label>
        <select id="dm" className="input" value={f.delivery_method} onChange={(e) => set('delivery_method', e.target.value)}>{service.delivery.map((x) => <option key={x.value} value={x.value}>{x.label}</option>)}</select></div>
      {(d.needsEmail || d.needsAddress) && text('destination_name', 'Receiving institution / recipient name', { required: true })}
      {d.needsEmail && text('destination_email', 'Official email of receiving institution', { type: 'email', required: true })}
      {d.needsAddress && (<><div><label className="label" htmlFor="da">Full delivery address</label><textarea id="da" className="input" rows={3} required value={f.destination_address ?? ''} onChange={(e) => set('destination_address', e.target.value)} /></div>{text('recipient_phone', 'Recipient phone (optional)', { type: 'tel' })}</>)}
      {perUnit && text('quantity', 'Number of documents', { type: 'number', min: 1, max: 20, required: true })}
      <Alert tone="info">You will upload supporting documents and pay on the next screen.{unit ? ` Price: ₦${(unit * (perUnit ? Number(f.quantity) || 1 : 1)).toLocaleString('en-NG')}.` : ''}</Alert>
      {err && <Alert tone="danger">{err}</Alert>}
      <button className="btn-primary w-full" disabled={busy}>{busy ? 'Creating…' : 'Continue'}</button>
    </form>
  );
}
