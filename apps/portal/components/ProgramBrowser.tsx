'use client';
import { useMemo, useState } from 'react';
import Link from 'next/link';
import { CATEGORY_LABELS, CATEGORY_ORDER, computeCharge, describeRequirements, formatNaira, nairaToKobo, type Category } from '@unigate/shared';
import type { ProgramWithFee } from '@/lib/config';
import { EligibilityChecker } from './EligibilityChecker';

function priceOf(p: ProgramWithFee) {
  if (!p.fee) return null;
  const c = computeCharge(nairaToKobo(p.fee.amount_naira), p.fee.pass_gateway_fee);
  return { base: c.baseKobo / 100, fee: c.feeKobo / 100, total: c.totalKobo / 100 };
}

export function ProgramBrowser({ programs, sessionClose, initialCategory }: { programs: ProgramWithFee[]; sessionClose: string | null; initialCategory?: string }) {
  const [q, setQ] = useState('');
  const [cat, setCat] = useState<string>(initialCategory ?? '');
  const [faculty, setFaculty] = useState('');
  const [mode, setMode] = useState('');
  const [selected, setSelected] = useState<ProgramWithFee | null>(null);

  const faculties = useMemo(() => Array.from(new Set(programs.map((p) => p.faculty))).sort(), [programs]);
  const modes = useMemo(() => Array.from(new Set(programs.flatMap((p) => p.study_modes))).sort(), [programs]);
  const searching = q.trim().length > 0 || !!cat || !!faculty || !!mode;
  const list = useMemo(() => !searching ? [] : programs.filter((p) =>
    (!cat || p.category === cat) && (!faculty || p.faculty === faculty) && (!mode || p.study_modes.includes(mode)) &&
    (!q || `${p.title} ${p.department} ${p.faculty} ${p.code}`.toLowerCase().includes(q.toLowerCase())),
  ), [programs, q, cat, faculty, mode, searching]);

  return (
    <div>
      <div className="card mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="sm:col-span-2 lg:col-span-1"><label className="label" htmlFor="pq">Search</label>
          <input id="pq" className="input" type="search" placeholder="Programme, department…" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        <div><label className="label" htmlFor="pc">Category</label>
          <select id="pc" className="input" value={cat} onChange={(e) => setCat(e.target.value)}><option value="">All</option>{CATEGORY_ORDER.map((c) => <option key={c} value={c}>{CATEGORY_LABELS[c]}</option>)}</select></div>
        <div><label className="label" htmlFor="pf">Faculty</label>
          <select id="pf" className="input" value={faculty} onChange={(e) => setFaculty(e.target.value)}><option value="">All</option>{faculties.map((f) => <option key={f}>{f}</option>)}</select></div>
        <div><label className="label" htmlFor="pm">Study mode</label>
          <select id="pm" className="input" value={mode} onChange={(e) => setMode(e.target.value)}><option value="">All</option>{modes.map((m) => <option key={m}>{m}</option>)}</select></div>
      </div>

      {searching && <p className="mb-3 text-sm text-muted" aria-live="polite">{list.length} programme{list.length === 1 ? '' : 's'}</p>}
      {!searching && <div className="card text-center text-muted">Search for a programme above, or choose a category, to see results.</div>}
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {list.map((p) => {
          const price = priceOf(p);
          return (
            <li key={p.id} className="card flex flex-col !p-4">
              <span className="badge-info self-start">{CATEGORY_LABELS[p.category]}</span>
              <h2 className="mt-2 font-heading text-[16px] font-semibold leading-snug">{p.title}</h2>
              <p className="mt-1 text-xs text-muted">{p.faculty} · {p.department}</p>
              <p className="mt-1 text-xs text-muted">{p.study_modes.join(', ')}</p>
              <div className="mt-auto flex items-center justify-between pt-3">
                <p className="text-sm font-semibold text-primary">{price ? formatNaira(price.total) : 'Fee not set'}</p>
                <button className="btn-outline btn-sm" onClick={() => setSelected(p)}>Details &amp; eligibility</button>
              </div>
            </li>
          );
        })}
      </ul>
      {searching && list.length === 0 && <div className="card text-center text-muted">No programmes match your filters.</div>}

      {selected && <Drawer program={selected} sessionClose={sessionClose} onClose={() => setSelected(null)} />}
    </div>
  );
}

function Drawer({ program: p, sessionClose, onClose }: { program: ProgramWithFee; sessionClose: string | null; onClose: () => void }) {
  const price = priceOf(p);
  const close = p.closes_at ?? sessionClose;
  const open = (!close || Date.parse(close) > Date.now()) && (!p.opens_at || Date.parse(p.opens_at) <= Date.now());
  const lines = describeRequirements(p.category as Category, p.requirements_json);
  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/40" role="dialog" aria-modal="true" aria-label={p.title} onClick={onClose}>
      <div className="h-full w-full max-w-xl overflow-y-auto bg-surface p-5 shadow-xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between gap-3">
          <div>
            <span className="badge-info">{CATEGORY_LABELS[p.category]}</span>
            <h2 className="mt-2 font-heading text-xl font-bold">{p.title}</h2>
            <p className="text-sm text-muted">{p.faculty} · {p.department}</p>
          </div>
          <button className="btn-ghost btn-sm" onClick={onClose} aria-label="Close">✕</button>
        </div>
        <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
          <div><dt className="text-xs text-muted">Session</dt><dd className="font-medium">{p.session_label}</dd></div>
          <div><dt className="text-xs text-muted">Closing date</dt><dd className="font-medium">{close ? new Date(close).toLocaleDateString('en-NG', { dateStyle: 'medium' }) : 'To be announced'}</dd></div>
          <div><dt className="text-xs text-muted">Application fee</dt>
            <dd className="font-medium">{price ? formatNaira(price.total) : '—'}{price && price.fee > 0 && <span className="block text-xs font-normal text-muted">{formatNaira(price.base)} + {formatNaira(price.fee)} payment fee</span>}</dd></div>
          <div><dt className="text-xs text-muted">Study mode</dt><dd className="font-medium">{p.study_modes.join(', ')}</dd></div>
        </dl>
        <h3 className="mt-5 font-heading text-lg font-semibold">Requirements</h3>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">{lines.map((l, i) => <li key={i}>{l}</li>)}</ul>
        {!open && <div className="alert-warning mt-4">Applications for this programme are not currently open.</div>}
        <hr className="my-5 border-line" />
        <EligibilityChecker category={p.category} requirements={p.requirements_json} slug={p.slug} open={open} />
        <div className="mt-6 border-t border-line pt-4">
          <Link href={`/apply/${p.slug}`} className={open ? 'btn-primary w-full' : 'btn-outline w-full pointer-events-none opacity-50'} aria-disabled={!open}>Apply for this programme</Link>
        </div>
      </div>
    </div>
  );
}
