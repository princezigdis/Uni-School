'use client';
import Link from 'next/link';
import { useMemo, useRef, useState } from 'react';
import { APPLICATION_TYPES } from '@unigate/shared';
import { COUNTRIES } from '@/lib/countries';
import { Combobox } from './Combobox';

export interface StartProgram { slug: string; title: string; category: string; fee: number | null }

export function StartApplication({ programs, initialSlug }: { programs: StartProgram[]; initialSlug?: string }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const initial = programs.find((p) => p.slug === initialSlug);
  const [category, setCategory] = useState(APPLICATION_TYPES.find((t) => (t.categories as string[]).includes(initial?.category ?? ''))?.value ?? '');
  const dlg = useRef<HTMLDialogElement>(null);
    const [f, setF] = useState({ slug: initialSlug ?? '', nationality: '', surname: '', first_name: '', middle_name: '', other_name: '', email: '', phone: '', next_of_kin: '' });
  const [agree, setAgree] = useState(false);
  const [touched, setTouched] = useState(false);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF((s) => ({ ...s, [k]: e.target.value }));
  const typeCats = (APPLICATION_TYPES.find((t) => t.value === category)?.categories ?? []) as string[];
  const emailOk = /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(f.email);
  const phoneOk = /^[0-9+ ]{8,15}$/.test(f.phone);
  const ready = !!f.slug && !!f.nationality && f.surname.trim().length > 0 && f.first_name.trim().length > 0 && emailOk && phoneOk && agree && (!typeCats.includes('HRDC') || f.next_of_kin.trim().length > 1);
  const bad = (cond: boolean) => (touched && cond ? '!border-danger ring-1 ring-danger' : '');

  const typeOpts = useMemo(() => APPLICATION_TYPES.filter((t) => programs.some((p) => (t.categories as string[]).includes(p.category))).map((t) => ({ value: t.value, label: t.label })), [programs]);
  const inType = programs.filter((p) => typeCats.includes(p.category));
  const progOpts = inType.map((p) => ({ value: p.slug, label: p.title }));
  const countryOpts = useMemo(() => COUNTRIES.map((c) => ({ value: c, label: c })), []);
  const listed = inType;

  function openGuide() {
    const d = dlg.current; if (!d) return;
    if (!d.open) d.showModal();
    d.scrollTop = 0;
    requestAnimationFrame(() => { d.scrollTop = 0; });
  }
  function pickType(c: string) {
    setCategory(c); setF((s) => ({ ...s, slug: '' }));
    if (c) openGuide();
  }
  async function go(e: React.FormEvent) {
    e.preventDefault(); setTouched(true); setErr('');
    if (!ready || busy) return;
    setBusy(true);
    try {
      const r = await fetch('/api/applications/start', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(f) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.error ?? 'Could not start your application.');
      window.location.assign(`/pay/${j.ref}?new=1`);
    } catch (x: any) { setErr(x.message); setBusy(false); }
  }
  const field = (id: string, label: string, el: React.ReactNode) => (<div><label className="mb-0.5 block text-[13px] font-medium text-black" htmlFor={id}>{label}</label>{el}</div>);

  return (
    <form onSubmit={go} noValidate className="-mt-3 mx-auto max-w-xl rounded-[16px] bg-white p-3.5 shadow-lg sm:p-5 [&_.input]:!min-h-[36px] [&_.input]:!py-1 [&_.input]:!text-[15px]">
      <h1 className="font-heading text-[17px] font-bold leading-tight">Start application</h1>
      <p className="mt-0.5 text-[13px]">Fill the form below, then pay the application fee.</p>
      <div className="mt-2.5 space-y-2">
        {field('type', 'Select Application Type', <Combobox id="type" options={typeOpts} value={category} onChange={pickType} invalid={touched && !category} />)}
        {category && field('prog', 'Select Programme', (
          <div className="space-y-1">
            <Combobox id="prog" options={progOpts} value={f.slug} onChange={(v) => setF((s) => ({ ...s, slug: v }))} placeholder="--Please select a programme--" invalid={touched && !f.slug} />
            <button type="button" className="text-[13px] font-semibold text-primary underline" onClick={openGuide}>View guidelines and available programmes</button>
          </div>))}
        {field('nat', 'Nationality', <Combobox id="nat" options={countryOpts} value={f.nationality} onChange={(v) => setF((s) => ({ ...s, nationality: v }))} invalid={touched && !f.nationality} />)}
        <div className="grid grid-cols-2 gap-2">
          {field('sn', 'Surname', <input id="sn" className={`input ${bad(!f.surname.trim())}`} autoComplete="family-name" value={f.surname} onChange={set('surname')} />)}
          {field('fn', 'First name', <input id="fn" className={`input ${bad(!f.first_name.trim())}`} autoComplete="given-name" value={f.first_name} onChange={set('first_name')} />)}
          {field('mn', 'Middle name', <input id="mn" className="input" autoComplete="additional-name" value={f.middle_name} onChange={set('middle_name')} />)}
          {field('on', 'Other name', <input id="on" className="input" value={f.other_name} onChange={set('other_name')} />)}
        </div>
        {typeCats.includes('HRDC') && field('nk', 'Next of kin (full name)', <input id="nk" className={`input ${bad(f.next_of_kin.trim().length < 2)}`} value={f.next_of_kin} onChange={set('next_of_kin')} />)}
        {field('em', 'Email', <input id="em" type="email" className={`input ${bad(!emailOk)}`} autoComplete="email" value={f.email} onChange={set('email')} />)}
        {field('ph', 'Mobile number', <input id="ph" type="tel" inputMode="tel" className={`input ${bad(!phoneOk)}`} autoComplete="tel" placeholder="080…" value={f.phone} onChange={set('phone')} />)}
      </div>
      <p className="mt-2 flex gap-2 rounded-ctl bg-canvas p-2 text-[12px] leading-tight"><span aria-hidden className="mt-0.5 inline-flex h-4 w-4 flex-none items-center justify-center rounded-full bg-[#aaa] text-[10px] font-bold text-white">i</span>You will NOT be able to update your name or application type after submitting this page.</p>
      <label className="mt-2 flex items-center gap-2 text-[13px]"><input type="checkbox" className="h-4 w-4 rounded border-line accent-[#5C1510]" checked={agree} onChange={(e) => setAgree(e.target.checked)} /> <span>I agree to the <Link href="/terms" className="text-primary underline" target="_blank">terms of use</Link></span></label>
      {touched && !agree && <p role="alert" className="mt-1 text-[13px] text-danger">Please agree to the terms of use to continue.</p>}
      {err && <p role="alert" className="mt-2 text-[13px] text-danger">{err}</p>}
      <div className="mt-2.5 grid grid-cols-2 gap-2">
        <button className={`btn-primary !min-h-[38px] text-[14px] ${ready ? '' : 'opacity-60'}`} aria-disabled={!ready} disabled={busy}>{busy ? 'Please wait…' : 'Continue'}</button>
        <Link href="/" className="btn-outline !min-h-[38px] text-[14px]">Cancel</Link>
      </div>

      <dialog ref={dlg} aria-labelledby="gl-title" onClose={() => { const a = document.activeElement as HTMLElement | null; if (a && a !== document.body) a.blur(); }} className="mx-auto mb-auto mt-[7vh] max-h-[80vh] w-[calc(100%-32px)] max-w-xl overflow-y-auto rounded-[20px] p-0 shadow-2xl backdrop:bg-black/60">
        <div className="p-5 sm:p-6">
          <h2 id="gl-title" tabIndex={-1} className="font-heading text-[18px] font-bold leading-tight">Guidelines For Filling The Application Form</h2>
          <ol className="mt-3 list-decimal space-y-1.5 pl-6 text-[14px] leading-snug">
            <li>Fill in your details on this page and press Continue. You will receive a <strong>10-digit reference number</strong>. Confirm it, then pay the application fee on Paystack (card, bank transfer or USSD).</li>
            <li>Save your reference number. You can pay later from <strong>Pay application fees</strong> by entering it.</li>
            <li>To fill the application form, use <strong>Continue application</strong> and enter your reference number and surname. Your progress is saved automatically.</li>
            <li>Upload a clear passport photograph and the documents asked for, check the summary, then submit.</li>
            <li>After submitting, print your photocard / acknowledgement slip and payment receipt. The slip carries a QR code the school can scan to confirm it is genuine.</li>
            <li>Track your application any time with <strong>Track</strong> and check back for requests to correct a document.</li>
          </ol>
          <h3 className="mt-5 font-heading text-[18px] font-bold leading-tight">Please view the available programmes below.</h3>
          <p className="mt-2 text-[14px] leading-snug">Ensure that the programme you wish to apply for is available before proceeding. You will only be able to apply for programmes on this list. Application fees may not be refunded if you make payment and the programme you wish to apply for is not on this list.</p>
          <ul className="mt-3 divide-y divide-line rounded-ctl border border-line">
            {listed.map((p) => (
              <li key={p.slug} className="px-3 py-2 text-[12px] leading-snug">{p.title}</li>))}
          </ul>
          <button type="button" className="btn-outline mt-4 w-full text-[15px]" onClick={() => dlg.current?.close()}>Close</button>
        </div>
      </dialog>
    </form>
  );
}
