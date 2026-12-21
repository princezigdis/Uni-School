'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { CATEGORY_LABELS, CATEGORY_ORDER } from '@unigate/shared';
import { COUNTRIES } from '@/lib/countries';

export interface StartProgram { slug: string; title: string; category: string }
export const START_KEY = 'unigate:start';

export function StartApplication({ programs, initialSlug }: { programs: StartProgram[]; initialSlug?: string }) {
  const router = useRouter();
  const [f, setF] = useState({ slug: initialSlug ?? '', nationality: '', surname: '', first_name: '', middle_name: '', other_name: '', email: '', phone: '' });
  const [agree, setAgree] = useState(false);
  const [touched, setTouched] = useState(false);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF((s) => ({ ...s, [k]: e.target.value }));
  const emailOk = /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(f.email);
  const phoneOk = /^[0-9+ ]{8,15}$/.test(f.phone);
  const ready = !!f.slug && !!f.nationality && f.surname.trim().length > 0 && f.first_name.trim().length > 0 && emailOk && phoneOk && agree;
  const bad = (cond: boolean) => (touched && cond ? '!border-danger ring-1 ring-danger' : '');

  function go(e: React.FormEvent) {
    e.preventDefault(); setTouched(true);
    if (!ready) return;
    try { localStorage.setItem(START_KEY, JSON.stringify({ ...f, ts: Date.now() })); } catch { /* private mode: user re-enters later */ }
    router.push(`/apply/${f.slug}`);
  }

  const groups = CATEGORY_ORDER.map((c) => ({ c, items: programs.filter((p) => p.category === c) })).filter((g) => g.items.length);
  const field = (id: string, label: string, el: React.ReactNode) => (<div><label className="label !text-[17px] !font-medium !text-black" htmlFor={id}>{label}</label>{el}</div>);

  return (
    <form onSubmit={go} noValidate className="mx-auto max-w-xl rounded-[24px] bg-white p-5 shadow-lg sm:p-7">
      <h1 className="font-heading text-[24px] font-bold">Start application</h1>
      <p className="mt-6 text-[20px]">Fill the form below to start your application</p>
      <div className="mt-6 space-y-4">
        {field('type', 'Select Application Type', (
          <select id="type" className={`input ${bad(!f.slug)}`} value={f.slug} onChange={set('slug')} required>
            <option value="">--Please select an option--</option>
            {groups.map((g) => (
              <optgroup key={g.c} label={CATEGORY_LABELS[g.c as keyof typeof CATEGORY_LABELS] ?? g.c}>
                {g.items.map((p) => <option key={p.slug} value={p.slug}>{p.title}</option>)}
              </optgroup>))}
          </select>))}
        {field('nat', 'Nationality', (
          <select id="nat" className={`input ${bad(!f.nationality)}`} value={f.nationality} onChange={set('nationality')} required>
            <option value="">--Please select an option--</option>
            {COUNTRIES.map((c) => <option key={c}>{c}</option>)}
          </select>))}
        {field('sn', 'Surname', <input id="sn" className={`input ${bad(!f.surname.trim())}`} autoComplete="family-name" value={f.surname} onChange={set('surname')} />)}
        {field('fn', 'First name', <input id="fn" className={`input ${bad(!f.first_name.trim())}`} autoComplete="given-name" value={f.first_name} onChange={set('first_name')} />)}
        {field('mn', 'Middle name', <input id="mn" className="input" autoComplete="additional-name" value={f.middle_name} onChange={set('middle_name')} />)}
        {field('on', 'Other name', <input id="on" className="input" value={f.other_name} onChange={set('other_name')} />)}
        {field('em', 'Email', <input id="em" type="email" className={`input ${bad(!emailOk)}`} autoComplete="email" value={f.email} onChange={set('email')} />)}
        {field('ph', 'Mobile number', <input id="ph" type="tel" inputMode="tel" className={`input ${bad(!phoneOk)}`} autoComplete="tel" placeholder="080…" value={f.phone} onChange={set('phone')} />)}
      </div>
      <p className="mt-4 flex gap-3 rounded-ctl bg-canvas p-3 text-[17px] leading-snug"><span aria-hidden className="mt-0.5 inline-flex h-6 w-6 flex-none items-center justify-center rounded-full bg-[#aaa] text-sm font-bold text-white">i</span>Please note that you will NOT be able to update your name or application type after submitting this page.</p>
      <label className="mt-3 flex items-center gap-3 text-[18px]"><input type="checkbox" className="h-6 w-6 rounded border-line accent-[#5C1510]" checked={agree} onChange={(e) => setAgree(e.target.checked)} /> <span>I agree to the <Link href="/terms" className="text-primary underline" target="_blank">terms of use</Link></span></label>
      {touched && !agree && <p role="alert" className="mt-1 text-sm text-danger">Please agree to the terms of use to continue.</p>}
      <div className="mt-4 grid grid-cols-2 gap-4">
        <button className={`btn-primary text-[20px] ${ready ? '' : 'opacity-60'}`} aria-disabled={!ready}>Continue</button>
        <Link href="/" className="btn-outline text-[20px]">Cancel</Link>
      </div>
    </form>
  );
}
