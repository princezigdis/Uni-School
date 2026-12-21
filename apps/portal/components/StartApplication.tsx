'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useRef, useState } from 'react';
import { CATEGORY_LABELS, CATEGORY_ORDER, formatNaira } from '@unigate/shared';
import { COUNTRIES } from '@/lib/countries';

export interface StartProgram { slug: string; title: string; category: string; fee: number | null }
export const START_KEY = 'unigate:start';

export function StartApplication({ programs, initialSlug }: { programs: StartProgram[]; initialSlug?: string }) {
  const router = useRouter();
  const initial = programs.find((p) => p.slug === initialSlug);
  const [category, setCategory] = useState(initial?.category ?? '');
  const dlg = useRef<HTMLDialogElement>(null);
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

  const types = CATEGORY_ORDER.filter((c) => programs.some((p) => p.category === c));
  const inType = programs.filter((p) => p.category === category);
  const typeLabel = (c: string) => CATEGORY_LABELS[c as keyof typeof CATEGORY_LABELS] ?? c;
  function pickType(e: React.ChangeEvent<HTMLSelectElement>) {
    const c = e.target.value; setCategory(c); setF((s) => ({ ...s, slug: '' }));
    if (c) dlg.current?.showModal();
  }
  function choose(slug: string) { setF((s) => ({ ...s, slug })); dlg.current?.close(); }

  const field = (id: string, label: string, el: React.ReactNode) => (<div><label className="label !text-[17px] !font-medium !text-black" htmlFor={id}>{label}</label>{el}</div>);

  return (
    <form onSubmit={go} noValidate className="mx-auto max-w-xl rounded-[24px] bg-white p-5 shadow-lg sm:p-7">
      <h1 className="font-heading text-[24px] font-bold">Start application</h1>
      <p className="mt-6 text-[20px]">Fill the form below to start your application</p>
      <div className="mt-6 space-y-4">
        {field('type', 'Select Application Type', (
          <select id="type" className={`input ${bad(!category)}`} value={category} onChange={pickType} required>
            <option value="">--Please select an option--</option>
            {types.map((c) => <option key={c} value={c}>{typeLabel(c)}</option>)}
          </select>))}
        {category && field('prog', 'Select Programme', (
          <div className="space-y-1">
            <select id="prog" className={`input ${bad(!f.slug)}`} value={f.slug} onChange={set('slug')} required>
              <option value="">--Please select a programme--</option>
              {inType.map((p) => <option key={p.slug} value={p.slug}>{p.title}</option>)}
            </select>
            <button type="button" className="text-sm font-semibold text-primary underline" onClick={() => dlg.current?.showModal()}>View guidelines and available programmes</button>
          </div>))}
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
          <dialog ref={dlg} aria-labelledby="gl-title" className="m-auto max-h-[90vh] w-[calc(100%-24px)] max-w-xl overflow-y-auto rounded-[24px] p-0 backdrop:bg-black/60">
        <div className="p-6 sm:p-8">
          <h2 id="gl-title" className="font-heading text-[26px] font-bold leading-tight">Guidelines For Filling The Application Form</h2>
          <ol className="mt-5 list-decimal space-y-2 pl-7 text-[17px] leading-snug">
            <li>Fill in the details on this page, then continue to create your account or log in.</li>
            <li>Complete the application form step by step. Your progress is saved automatically, so you can stop and continue later from <strong>Continue application</strong>.</li>
            <li>Upload a clear digital passport photograph (JPEG, white background) and the documents asked for. Large photos are reduced automatically.</li>
            <li>Check the summary, then pay the application fee online with Paystack (card, bank transfer or USSD). The amount is fixed by the school.</li>
            <li>After payment your application is submitted automatically. Open your dashboard to print your photocard / acknowledgement slip and payment receipt.</li>
            <li>Keep a printed copy of your slip. It carries a QR code that the school can scan to confirm it is genuine.</li>
            <li>Track your application any time with <strong>Track</strong>, and watch your email and dashboard for requests to correct a document.</li>
          </ol>
          <h3 className="mt-8 font-heading text-[26px] font-bold leading-tight">Please view the available programmes below.</h3>
          <p className="mt-4 text-[17px] leading-snug">Ensure that the programme you wish to apply for is available before proceeding. You will only be able to apply for programmes on this list. Application fees may not be refunded if you make payment and the programme you wish to apply for is not on this list.</p>
          <ul className="mt-5 space-y-2">
            {inType.map((p) => (
              <li key={p.slug}>
                <button type="button" onClick={() => choose(p.slug)} className="flex w-full items-center justify-between gap-3 rounded-ctl border border-line px-3 py-3 text-left text-[16px] hover:border-accent hover:bg-canvas">
                  <span>{p.title}</span>
                  <span className="flex-none text-sm font-semibold text-accent">{p.fee != null ? formatNaira(p.fee) : ''}</span>
                </button>
              </li>))}
          </ul>
          <p className="mt-2 text-sm text-muted">Tap a programme to select it.</p>
          <button type="button" className="btn-outline mt-5 w-full" onClick={() => dlg.current?.close()}>Close</button>
        </div>
      </dialog>
    </form>
  );
}
