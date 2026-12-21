'use client';
import { useEffect, useId, useMemo, useRef, useState } from 'react';

export interface Opt { value: string; label: string }

/** Searchable dropdown: type to filter, tap to choose, X to clear. */
export function Combobox({ id, options, value, onChange, placeholder = '--Please select an option--', invalid, onOpenChange }: {
  id: string; options: Opt[]; value: string; onChange: (v: string) => void; placeholder?: string; invalid?: boolean; onOpenChange?: (o: boolean) => void;
}) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const [active, setActive] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  const listId = useId();
  const selected = options.find((o) => o.value === value);
  const shown = useMemo(() => {
    const t = q.trim().toLowerCase();
    return t ? options.filter((o) => o.label.toLowerCase().includes(t)) : options;
  }, [options, q]);

  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent | TouchEvent) => { if (box.current && !box.current.contains(e.target as Node)) close(); };
    document.addEventListener('mousedown', away); document.addEventListener('touchstart', away);
    return () => { document.removeEventListener('mousedown', away); document.removeEventListener('touchstart', away); };
  });
  function close() { setOpen(false); setQ(''); onOpenChange?.(false); }
  function pick(o: Opt) { onChange(o.value); close(); }
  function key(e: React.KeyboardEvent) {
    if (e.key === 'ArrowDown') { e.preventDefault(); setOpen(true); setActive((a) => Math.min(a + 1, shown.length - 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)); }
    else if (e.key === 'Enter' && open) { e.preventDefault(); if (shown[active]) pick(shown[active]); }
    else if (e.key === 'Escape') close();
  }

  return (
    <div ref={box} className="relative">
      <input id={id} role="combobox" aria-expanded={open} aria-controls={listId} aria-autocomplete="list" autoComplete="off"
        className={`input pr-16 ${invalid ? '!border-danger ring-1 ring-danger' : ''}`}
        placeholder={selected ? selected.label : placeholder}
        value={open ? q : selected?.label ?? ''}
        onFocus={() => { setOpen(true); setActive(0); onOpenChange?.(true); }}
        onChange={(e) => { setQ(e.target.value); setOpen(true); setActive(0); }}
        onKeyDown={key} />
      <span className="absolute inset-y-0 right-2 flex items-center gap-1">
        {value && <button type="button" aria-label="Clear" className="px-1 text-lg leading-none text-muted" onClick={() => { onChange(''); setQ(''); }}>×</button>}
        <span aria-hidden className="pointer-events-none px-1 text-xs text-muted">{open ? '▲' : '▼'}</span>
      </span>
      {open && (
        <ul id={listId} role="listbox" className="absolute z-30 mt-1 max-h-60 w-full overflow-auto rounded-ctl border border-line bg-white py-1 text-[14px] shadow-lg">
          {shown.length === 0 && <li className="px-3 py-2 text-muted">No match</li>}
          {shown.map((o, i) => (
            <li key={o.value} role="option" aria-selected={o.value === value}
              className={`cursor-pointer px-3 py-2 ${i === active ? 'bg-canvas' : ''} ${o.value === value ? 'font-semibold' : ''}`}
              onMouseEnter={() => setActive(i)} onMouseDown={(e) => e.preventDefault()} onClick={() => pick(o)}>{o.label}</li>))}
        </ul>)}
    </div>
  );
}
