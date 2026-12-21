'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { DynamicForm, Alert } from '@unigate/ui';
import { formatNaira, validateStep, validateAll, type FormField, type FormStep, type UploadedFileRef } from '@unigate/shared';
import { createClient } from '@/lib/supabase/client';

interface Props {
  slug: string; programTitle: string; studyModes: string[];
  steps: FormStep[];
  app: { ref: string; form_data: Record<string, any>; updated_at: string; paid: boolean; edit_mode: boolean } | null;
  defaultPhone: string; email: string;
  price: { base: number; fee: number; total: number } | null;
}
type Save = 'saved' | 'saving' | 'local' | 'error';

function show(field: FormField, v: any): string {
  if (v === undefined || v === null || v === '') return '—';
  if (field.type === 'file') return v?.name ?? 'Uploaded';
  if (field.type === 'checkbox') return v ? 'Yes' : 'No';
  if (field.type === 'repeater') return Array.isArray(v) ? `${v.length} ${v.length === 1 ? 'entry' : 'entries'}` : '—';
  return String(v);
}

export function ApplyStepper({ slug, programTitle, studyModes, steps, app: initialApp, defaultPhone, email, price }: Props) {
  const router = useRouter();
  const [ref, setRef] = useState(initialApp?.ref ?? '');
  const editMode = !!initialApp?.edit_mode;
  const total = steps.length + 2; // confirm + schema steps + review
  const [idx, setIdx] = useState(initialApp ? 1 : 0);
  const [data, setData] = useState<Record<string, any>>(initialApp?.form_data ?? (defaultPhone ? { phone: defaultPhone } : {}));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [save, setSave] = useState<Save>('saved');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string>('');
  const [agree, setAgree] = useState(false);
  const dirty = useRef(false);
  const dataRef = useRef(data); dataRef.current = data;
  const key = ref ? `unigate:draft:${ref}` : '';

  // Carry over the details typed on the "Start application" page (new applications only)
  useEffect(() => {
    if (initialApp) return;
    try {
      const raw = localStorage.getItem('unigate:start'); if (!raw) return;
      const st = JSON.parse(raw) as Record<string, string>;
      if (st.slug !== slug) return;
      setData((d) => ({ ...d, surname: st.surname, first_name: st.first_name, ...(st.middle_name ? { middle_name: st.middle_name } : {}), nationality: st.nationality, ...(st.phone ? { phone: st.phone } : {}), ...d }));
      dirty.current = true;
    } catch { /* ignore */ }
  }, [initialApp, slug]);

  // Restore a newer on-device copy (phone battery died or data dropped mid-form)
  useEffect(() => {
    if (!key || !initialApp) return;
    try {
      const raw = localStorage.getItem(key);
      if (raw) { const l = JSON.parse(raw) as { ts: number; data: Record<string, any> }; if (l.ts > Date.parse(initialApp.updated_at)) { setData(l.data); dirty.current = true; setSave('local'); } }
    } catch { /* ignore */ }
  }, [key, initialApp]);

  const sync = useCallback(async () => {
    if (!ref || !dirty.current) return true;
    setSave('saving');
    const { error } = await createClient().from('applications').update({ form_data: dataRef.current }).eq('ref_number', ref);
    if (error) { setSave(navigator.onLine ? 'error' : 'local'); return false; }
    dirty.current = false; setSave('saved'); return true;
  }, [ref]);

  useEffect(() => {
    const t = setInterval(() => { void sync(); }, 20000);
    const onVis = () => { if (document.visibilityState === 'hidden') void sync(); };
    const onOnline = () => { void sync(); };
    document.addEventListener('visibilitychange', onVis); window.addEventListener('online', onOnline);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', onVis); window.removeEventListener('online', onOnline); };
  }, [sync]);

  function change(k: string, v: any) {
    setData((d) => {
      const next = { ...d, [k]: v };
      dirty.current = true; setSave('local');
      if (key) try { localStorage.setItem(key, JSON.stringify({ ts: Date.now(), data: next })); } catch { /* storage full */ }
      return next;
    });
    if (errors[k]) setErrors((e) => { const { [k]: _, ...rest } = e; return rest; });
  }

  async function upload(field: FormField, file: File): Promise<UploadedFileRef> {
    const pre = await fetch('/api/uploads/presign', { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ kind: 'application', ref, doc_type: field.field_key, mime: file.type, size: file.size }) });
    const p = await pre.json(); if (!pre.ok) throw new Error(p.error ?? 'Upload failed.');
    const { error } = await createClient().storage.from('unigate-documents-private').uploadToSignedUrl(p.path, p.token, file, { contentType: file.type });
    if (error) throw new Error('Upload failed. Check your connection and try again.');
    const conf = await fetch('/api/uploads/confirm', { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ kind: 'application', ref, doc_type: field.field_key, path: p.path, filename: file.name }) });
    const c = await conf.json(); if (!conf.ok) throw new Error(c.error ?? 'Upload failed.');
    return c as UploadedFileRef;
  }

  async function start() {
    const e: Record<string, string> = {};
    if (!data.phone || !/^[0-9+ ]{8,15}$/.test(String(data.phone))) e.phone = 'Enter a valid phone number.';
    if (studyModes.length > 1 && !data.study_mode) e.study_mode = 'Choose a study mode.';
    setErrors(e); if (Object.keys(e).length) return;
    setBusy(true); setMsg('');
    const finalData = { ...data, study_mode: data.study_mode ?? studyModes[0] };
    try {
      let r = ref;
      if (!r) {
        const res = await fetch('/api/applications', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ slug }) });
        const j = await res.json(); if (!res.ok) throw new Error(j.error ?? 'Could not start.');
        r = j.ref; setRef(r); try { localStorage.removeItem('unigate:start'); } catch { /* ignore */ }
      }
      dirty.current = true; setData(finalData); dataRef.current = finalData;
      const { error } = await createClient().from('applications').update({ form_data: finalData }).eq('ref_number', r);
      if (error) throw new Error('Could not save. Check your connection.');
      dirty.current = false; setSave('saved'); setIdx(1);
    } catch (e: any) { setMsg(e.message); } finally { setBusy(false); }
  }

  async function next() {
    const step = steps[idx - 1];
    const errs = validateStep(step, data);
    setErrors(errs);
    if (Object.keys(errs).length) { setMsg('Please fix the highlighted fields.'); window.scrollTo({ top: 0, behavior: 'smooth' }); return; }
    setMsg(''); await sync(); setIdx(idx + 1); window.scrollTo({ top: 0 });
  }

  async function submit() {
    setMsg('');
    const errs = validateAll(steps, data);
    if (Object.keys(errs).length) {
      setErrors(errs);
      const firstBad = steps.findIndex((s) => s.fields.some((f) => errs[f.field_key]));
      setIdx(firstBad + 1); setMsg('Some required information is missing. We moved you to the first problem.'); return;
    }
    if (!agree) { setMsg('Please tick the declaration to continue.'); return; }
    setBusy(true);
    try {
      if (!(await sync())) throw new Error('Could not save your answers. Check your connection and try again.');
      if (editMode) {
        const r = await fetch(`/api/applications/${ref}/finish-edit`, { method: 'POST' });
        const j = await r.json(); if (!r.ok) throw new Error(j.error ?? 'Could not save changes.');
        try { localStorage.removeItem(key); } catch { /* ignore */ }
        router.push(`/dashboard/application/${ref}`); return;
      }
      const r = await fetch('/api/payments/initialize', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ kind: 'application', ref }) });
      const j = await r.json();
      if (!r.ok) { if (j.errors) setErrors(j.errors); throw new Error(j.error ?? 'Could not start payment.'); }
      try { localStorage.removeItem(key); } catch { /* ignore */ }
      window.location.assign(j.authorization_url);
    } catch (e: any) { setMsg(e.message); setBusy(false); }
  }

  const pct = Math.round((idx / (total - 1)) * 100);
  const title = idx === 0 ? 'Account & programme' : idx === total - 1 ? 'Review & pay' : steps[idx - 1].title;
  const saveLabel = { saved: 'All changes saved', saving: 'Saving…', local: 'Saved on this phone', error: 'Could not sync. Will retry.' }[save];

  return (
    <div className="mx-auto max-w-2xl">
      <div className="mb-4">
        <div className="mb-1 flex items-center justify-between text-xs text-muted"><span>Step {idx + 1} of {total}</span><span aria-live="polite">{ref && saveLabel}</span></div>
        <div className="h-2 rounded-full bg-line" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}><div className="h-2 rounded-full bg-accent transition-all" style={{ width: `${pct}%` }} /></div>
      </div>
      <div className="card space-y-5">
        <div><h1 className="font-heading text-[22px] font-bold leading-tight">{title}</h1><p className="text-sm text-muted">{programTitle}{ref && <> · <span className="ref">{ref}</span></>}</p></div>
        {editMode && <Alert tone="info">Editing is unlocked once. Correct your details, then save at the last step.</Alert>}

        {idx === 0 && (
          <div className="space-y-4">
            <div className="rounded-ctl bg-canvas p-3 text-sm"><p className="text-xs text-muted">Signed in as</p><p className="font-medium">{email}</p></div>
            <div><label className="label" htmlFor="phone">Phone number <span className="text-danger">*</span></label>
              <input id="phone" type="tel" inputMode="tel" className={`input ${errors.phone ? 'input-error' : ''}`} value={data.phone ?? ''} onChange={(e) => change('phone', e.target.value)} />
              {errors.phone && <p className="field-error">{errors.phone}</p>}</div>
            {studyModes.length > 1 && (
              <div><label className="label" htmlFor="sm">Study mode <span className="text-danger">*</span></label>
                <select id="sm" className={`input ${errors.study_mode ? 'input-error' : ''}`} value={data.study_mode ?? ''} onChange={(e) => change('study_mode', e.target.value)}><option value="">Select…</option>{studyModes.map((m) => <option key={m}>{m}</option>)}</select>
                {errors.study_mode && <p className="field-error">{errors.study_mode}</p>}</div>
            )}
            <Alert tone="info">Your answers are saved automatically as you type, even if your data drops.</Alert>
          </div>
        )}

        {idx > 0 && idx < total - 1 && (
          <DynamicForm fields={steps[idx - 1].fields} data={data} errors={errors} onChange={change} upload={upload} idPrefix={`s${idx}`} />
        )}

        {idx === total - 1 && (
          <div className="space-y-5">
            {steps.map((s, si) => (
              <section key={s.step_number} className="rounded-card border border-line">
                <div className="flex items-center justify-between border-b border-line bg-canvas px-3 py-2"><h2 className="font-heading text-sm font-semibold">{s.title}</h2>
                  <button className="text-xs font-semibold text-primary underline" onClick={() => setIdx(si + 1)}>Edit</button></div>
                <dl className="divide-y divide-line text-sm">
                  {s.fields.map((f) => (
                    <div key={f.field_key} className="grid grid-cols-2 gap-2 px-3 py-2"><dt className="text-muted">{f.label}</dt>
                      <dd className={`break-words font-medium ${errors[f.field_key] ? 'text-danger' : ''}`}>{show(f, data[f.field_key])}</dd></div>
                  ))}
                </dl>
              </section>
            ))}
            {!editMode && price && (
              <div className="rounded-card border border-line bg-canvas p-3 text-sm">
                <div className="flex justify-between"><span>Application fee</span><span>{formatNaira(price.base)}</span></div>
                {price.fee > 0 && <div className="flex justify-between text-muted"><span>Payment processing fee</span><span>{formatNaira(price.fee)}</span></div>}
                <div className="mt-1 flex justify-between border-t border-line pt-1 font-semibold"><span>Total</span><span>{formatNaira(price.total)}</span></div>
              </div>
            )}
            <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-1" checked={agree} onChange={(e) => setAgree(e.target.checked)} />
              <span>I declare that the information and documents I have supplied are true and complete. I understand false information may lead to disqualification.</span></label>
          </div>
        )}

        {msg && <Alert tone="danger">{msg}</Alert>}

        <div className="flex gap-3">
          {idx > 0 && <button className="btn-outline" disabled={busy} onClick={() => { void sync(); setIdx(idx - 1); setMsg(''); window.scrollTo({ top: 0 }); }}>Back</button>}
          <div className="flex-1" />
          {idx === 0 && <button className="btn-primary" disabled={busy} onClick={start}>{busy ? 'Saving…' : 'Continue'}</button>}
          {idx > 0 && idx < total - 1 && <button className="btn-primary" disabled={busy} onClick={next}>Continue</button>}
          {idx === total - 1 && <button className="btn-accent" disabled={busy} onClick={submit}>{busy ? 'Please wait…' : editMode ? 'Save changes' : price ? `Pay ${formatNaira(price.total)} with Paystack` : 'Pay with Paystack'}</button>}
        </div>
      </div>
    </div>
  );
}
