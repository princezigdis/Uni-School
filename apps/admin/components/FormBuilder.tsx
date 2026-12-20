'use client';
import { useState } from 'react';

type Field = { field_key: string; label: string; type: string; required?: boolean; placeholder?: string; help?: string; options?: string[]; fields?: Field[]; [k: string]: unknown };
type Step = { step_number: number; title: string; fields: Field[] };
const TYPES = ['text', 'textarea', 'number', 'date', 'select', 'radio', 'checkbox', 'file', 'repeater'];
const slug = (t: string) => t.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').replace(/^(\d)/, 'f_$1').slice(0, 40);

export function FormBuilder({ initial, action, category }: { initial: { steps: Step[] }; action: (fd: FormData) => Promise<void>; category: string }) {
  const [steps, setSteps] = useState<Step[]>(() => JSON.parse(JSON.stringify(initial.steps)));
  const [raw, setRaw] = useState<string | null>(null);
  const [rawErr, setRawErr] = useState('');
  const json = raw ?? JSON.stringify({ steps }, null, 2);

  const setField = (si: number, fi: number, patch: Partial<Field>) => setSteps((s) => s.map((st, i) => i !== si ? st : { ...st, fields: st.fields.map((f, j) => (j === fi ? { ...f, ...patch } : f)) }));
  const move = <T,>(arr: T[], i: number, d: number) => { const j = i + d; if (j < 0 || j >= arr.length) return arr; const c = [...arr]; [c[i], c[j]] = [c[j], c[i]]; return c; };

  function applyRaw(text: string) {
    setRaw(text);
    try { const p = JSON.parse(text); if (!Array.isArray(p.steps)) throw new Error('Needs a "steps" list'); setSteps(p.steps); setRawErr(''); }
    catch (e: any) { setRawErr(e.message); }
  }

  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="category" value={category} />
      <input type="hidden" name="schema" value={json} />
      <div className="grid gap-4 xl:grid-cols-2">
        <div className="space-y-4">
          {steps.map((st, si) => (
            <section key={si} className="card space-y-3">
              <div className="flex items-center gap-2">
                <span className="badge">Step {si + 2}</span>
                <input aria-label="Step title" className="input" value={st.title} onChange={(e) => { setRaw(null); setSteps((s) => s.map((x, i) => (i === si ? { ...x, title: e.target.value } : x))); }} />
                <button type="button" className="btn-ghost btn-sm" aria-label="Move step up" onClick={() => { setRaw(null); setSteps((s) => move(s, si, -1)); }}>↑</button>
                <button type="button" className="btn-ghost btn-sm" aria-label="Move step down" onClick={() => { setRaw(null); setSteps((s) => move(s, si, 1)); }}>↓</button>
                <button type="button" className="btn-ghost btn-sm text-danger" aria-label="Delete step" onClick={() => { if (confirm('Delete this whole step and its fields?')) { setRaw(null); setSteps((s) => s.filter((_, i) => i !== si)); } }}>✕</button>
              </div>
              {st.fields.map((f, fi) => (
                <div key={fi} className="space-y-2 rounded-card border border-line p-3">
                  <div className="grid gap-2 sm:grid-cols-2">
                    <input aria-label="Label" className="input" placeholder="Label" value={f.label} onChange={(e) => { setRaw(null); const label = e.target.value; setField(si, fi, { label, ...(f.field_key === slug(f.label) || !f.field_key ? { field_key: slug(label) } : {}) }); }} />
                    <input aria-label="Field key" className="input ref" placeholder="field_key" value={f.field_key} onChange={(e) => { setRaw(null); setField(si, fi, { field_key: e.target.value }); }} />
                    <select aria-label="Type" className="input" value={f.type} onChange={(e) => { setRaw(null); setField(si, fi, { type: e.target.value }); }}>{TYPES.map((t) => <option key={t}>{t}</option>)}</select>
                    <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={!!f.required} onChange={(e) => { setRaw(null); setField(si, fi, { required: e.target.checked }); }} /> Required</label>
                  </div>
                  {(f.type === 'select' || f.type === 'radio') && (
                    <textarea aria-label="Options, one per line" rows={3} className="input" placeholder="One option per line" value={(f.options ?? []).join('\n')} onChange={(e) => { setRaw(null); setField(si, fi, { options: e.target.value.split('\n').map((x) => x.trim()).filter(Boolean) }); }} />)}
                  {f.type === 'repeater' && <p className="hint">Repeater rows are edited in the JSON panel (the <code>fields</code> list).</p>}
                  <input aria-label="Help text" className="input" placeholder="Help text (optional)" value={f.help ?? ''} onChange={(e) => { setRaw(null); setField(si, fi, { help: e.target.value }); }} />
                  <div className="flex gap-2">
                    <button type="button" className="btn-ghost btn-sm" onClick={() => { setRaw(null); setSteps((s) => s.map((x, i) => (i === si ? { ...x, fields: move(x.fields, fi, -1) } : x))); }}>↑</button>
                    <button type="button" className="btn-ghost btn-sm" onClick={() => { setRaw(null); setSteps((s) => s.map((x, i) => (i === si ? { ...x, fields: move(x.fields, fi, 1) } : x))); }}>↓</button>
                    <button type="button" className="btn-ghost btn-sm text-danger" onClick={() => { setRaw(null); setSteps((s) => s.map((x, i) => (i === si ? { ...x, fields: x.fields.filter((_, j) => j !== fi) } : x))); }}>Remove field</button>
                  </div>
                </div>))}
              <button type="button" className="btn-outline btn-sm" onClick={() => { setRaw(null); setSteps((s) => s.map((x, i) => (i === si ? { ...x, fields: [...x.fields, { field_key: '', label: '', type: 'text' }] } : x))); }}>+ Add field</button>
            </section>))}
          <button type="button" className="btn-outline" onClick={() => { setRaw(null); setSteps((s) => [...s, { step_number: s.length + 2, title: 'New step', fields: [] }]); }}>+ Add step</button>
        </div>
        <section className="card h-fit space-y-2 xl:sticky xl:top-4">
          <h2 className="font-heading text-lg font-semibold">Raw JSON</h2>
          <p className="hint">Advanced: edit directly (repeaters, show_if, validation rules). The builder on the left updates as you type.</p>
          <textarea aria-label="Form JSON" rows={22} spellCheck={false} className="input ref text-xs" value={json} onChange={(e) => applyRaw(e.target.value)} />
          {rawErr && <p role="alert" className="text-sm text-danger">{rawErr}</p>}
        </section>
      </div>
      <button className="btn-primary" disabled={!!rawErr}>Save form (new version)</button>
    </form>
  );
}
