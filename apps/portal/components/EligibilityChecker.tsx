'use client';
import { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AWARD_CLASSES, DEGREE_CLASSES, DE_QUALIFICATIONS, GRADES, OLEVEL_SUBJECTS,
  checkEligibility, type Category, type EligibilityInput,
} from '@unigate/shared';

type Row = { subject: string; grade: string };
const blankRows = (n = 6): Row[] => Array.from({ length: n }, () => ({ subject: '', grade: '' }));

function OlevelInput({ sittings, setSittings, max }: { sittings: Row[][]; setSittings: (s: Row[][]) => void; max: number }) {
  return (
    <div className="space-y-3">
      {sittings.map((rows, si) => (
        <fieldset key={si} className="rounded-card border border-line p-3">
          <legend className="px-1 text-xs font-semibold text-muted">Sitting {si + 1}</legend>
          <div className="space-y-2">
            {rows.map((r, ri) => (
              <div key={ri} className="grid grid-cols-[1fr_88px] gap-2">
                <select aria-label={`Sitting ${si + 1} subject ${ri + 1}`} className="input" value={r.subject}
                  onChange={(e) => setSittings(sittings.map((s, i) => i === si ? s.map((x, j) => j === ri ? { ...x, subject: e.target.value } : x) : s))}>
                  <option value="">Subject</option>
                  {OLEVEL_SUBJECTS.map((s) => <option key={s}>{s}</option>)}
                </select>
                <select aria-label={`Sitting ${si + 1} grade ${ri + 1}`} className="input" value={r.grade}
                  onChange={(e) => setSittings(sittings.map((s, i) => i === si ? s.map((x, j) => j === ri ? { ...x, grade: e.target.value } : x) : s))}>
                  <option value="">Grade</option>
                  {GRADES.map((g) => <option key={g}>{g}</option>)}
                </select>
              </div>
            ))}
          </div>
          {rows.length < 9 && <button type="button" className="mt-2 text-xs font-semibold text-primary" onClick={() => setSittings(sittings.map((s, i) => i === si ? [...s, { subject: '', grade: '' }] : s))}>+ Add subject</button>}
        </fieldset>
      ))}
      {sittings.length < max && <button type="button" className="btn-outline btn-sm" onClick={() => setSittings([...sittings, blankRows(5)])}>+ Add second sitting</button>}
    </div>
  );
}

export function EligibilityChecker({ category, requirements, slug, open }: { category: Category; requirements: Record<string, any>; slug: string; open: boolean }) {
  const [sittings, setSittings] = useState<Row[][]>([blankRows()]);
  const [score, setScore] = useState('');
  const [qual, setQual] = useState('');
  const [award, setAward] = useState('');
  const [degreeClass, setDegreeClass] = useState('');
  const [cgpa, setCgpa] = useState('');
  const [scale, setScale] = useState('5');
  const [years, setYears] = useState('');
  const [ran, setRan] = useState(false);

  const input: EligibilityInput = useMemo(() => ({
    utme_score: score === '' ? undefined : Number(score),
    olevel: sittings.map((s) => s.filter((r) => r.subject && r.grade)),
    qualification_type: qual || undefined, class_of_award: award || undefined, degree_class: degreeClass || undefined,
    cgpa: cgpa === '' ? undefined : Number(cgpa), cgpa_scale: Number(scale),
    work_experience_years: years === '' ? undefined : Number(years),
  }), [sittings, score, qual, award, degreeClass, cgpa, scale, years]);

  const result = useMemo(() => (ran ? checkEligibility(category, requirements, input) : null), [ran, category, requirements, input]);
  const usesOlevel = !!requirements?.olevel;
  const maxSittings = requirements?.olevel?.max_sittings ?? 2;
  const tone = result?.verdict === 'green' ? 'success' : result?.verdict === 'amber' ? 'warning' : 'danger';

  return (
    <div className="space-y-4">
      <h3 className="font-heading text-lg font-semibold">Check if you qualify</h3>
      <p className="text-sm text-muted">Free and instant. Nothing is saved or charged.</p>
      {category === 'UTME' && (
        <div><label className="label" htmlFor="elig-score">UTME score</label>
          <input id="elig-score" className="input" type="number" inputMode="numeric" min={0} max={400} value={score} onChange={(e) => { setScore(e.target.value); setRan(false); }} /></div>
      )}
      {category === 'DE' && (
        <div className="grid gap-3 sm:grid-cols-2">
          <div><label className="label" htmlFor="elig-qual">Entry qualification</label>
            <select id="elig-qual" className="input" value={qual} onChange={(e) => { setQual(e.target.value); setRan(false); }}><option value="">Select…</option>{DE_QUALIFICATIONS.map((q) => <option key={q}>{q}</option>)}</select></div>
          {(qual === 'OND' || qual === 'HND') && (
            <div><label className="label" htmlFor="elig-award">Grade</label>
              <select id="elig-award" className="input" value={award} onChange={(e) => { setAward(e.target.value); setRan(false); }}><option value="">Select…</option>{AWARD_CLASSES.map((q) => <option key={q}>{q}</option>)}</select></div>
          )}
        </div>
      )}
      {(category === 'PG_PGD' || category === 'PG_MSC' || category === 'PG_PRO') && (
        <div className="grid gap-3 sm:grid-cols-2">
          <div><label className="label" htmlFor="elig-class">Class of first degree / HND</label>
            <select id="elig-class" className="input" value={degreeClass} onChange={(e) => { setDegreeClass(e.target.value); setRan(false); }}><option value="">Select…</option>{DEGREE_CLASSES.map((q) => <option key={q}>{q}</option>)}</select></div>
          {requirements?.work_experience_years && (
            <div><label className="label" htmlFor="elig-years">Years of work experience</label>
              <input id="elig-years" className="input" type="number" min={0} value={years} onChange={(e) => { setYears(e.target.value); setRan(false); }} /></div>
          )}
        </div>
      )}
      {category === 'PG_PHD' && (
        <div className="grid gap-3 sm:grid-cols-2">
          <div><label className="label" htmlFor="elig-cgpa">Master's CGPA</label>
            <input id="elig-cgpa" className="input" type="number" step="0.01" value={cgpa} onChange={(e) => { setCgpa(e.target.value); setRan(false); }} /></div>
          <div><label className="label" htmlFor="elig-scale">Out of</label>
            <select id="elig-scale" className="input" value={scale} onChange={(e) => { setScale(e.target.value); setRan(false); }}><option value="5">5.0</option><option value="4">4.0</option></select></div>
          {requirements?.alt_degree_class && (
            <div className="sm:col-span-2"><label className="label" htmlFor="elig-class2">Or class of first degree (M.Phil. route)</label>
              <select id="elig-class2" className="input" value={degreeClass} onChange={(e) => { setDegreeClass(e.target.value); setRan(false); }}><option value="">Select…</option>{DEGREE_CLASSES.map((q) => <option key={q}>{q}</option>)}</select></div>
          )}
        </div>
      )}
      {usesOlevel && <div><p className="label">O'Level results</p><OlevelInput sittings={sittings} setSittings={(s) => { setSittings(s); setRan(false); }} max={maxSittings} /></div>}

      <button type="button" className="btn-primary w-full sm:w-auto" onClick={() => setRan(true)}>Check eligibility</button>

      {result && (
        <div className={`alert-${tone}`} role="status">
          <p className="font-semibold">
            {result.verdict === 'green' && 'Eligible. You meet the requirements.'}
            {result.verdict === 'amber' && 'Review required. Please check the points below.'}
            {result.verdict === 'red' && 'Not eligible. Requirements are not met.'}
          </p>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">{result.reasons.map((r, i) => <li key={i}>{r.text}</li>)}</ul>
          {result.verdict !== 'red' && open && <Link href={`/apply/${slug}`} className="btn-primary mt-3">Start application</Link>}
          {result.verdict === 'red' && result.advice.length > 0 && (
            <div className="mt-3 space-y-2 border-t border-black/10 pt-3 text-sm text-ink">
              <p className="font-semibold">{result.advice[0]}</p>
              <ul className="list-disc space-y-1 pl-5">{result.advice.slice(1, -1).map((t, i) => <li key={i}>{t}</li>)}</ul>
              <p>{result.advice[result.advice.length - 1]}</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
