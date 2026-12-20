'use client';
import { useEffect, useState } from 'react';

export function Countdown({ closesAt, label }: { closesAt: string; label: string }) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => { setNow(Date.now()); const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);
  const diff = now === null ? null : Math.max(0, Date.parse(closesAt) - now);
  const parts = diff === null ? null : [
    ['Days', Math.floor(diff / 86400000)], ['Hours', Math.floor(diff / 3600000) % 24],
    ['Mins', Math.floor(diff / 60000) % 60], ['Secs', Math.floor(diff / 1000) % 60],
  ] as const;
  return (
    <div className="card text-center" aria-live="off">
      <p className="text-xs font-semibold uppercase tracking-wide text-muted">{label} closes in</p>
      {diff === 0 ? <p className="mt-2 font-heading text-xl font-bold text-danger">Applications have closed</p> : (
        <div className="mt-2 flex justify-center gap-3">
          {(parts ?? [['Days', '–'], ['Hours', '–'], ['Mins', '–'], ['Secs', '–']] as const).map(([k, v]) => (
            <div key={k} className="min-w-[56px] rounded-ctl bg-canvas px-2 py-2">
              <p className="font-heading text-2xl font-bold text-primary tabular-nums">{String(v).padStart(2, '0')}</p>
              <p className="text-[11px] text-muted">{k}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
