import type { ReactNode } from 'react';
import { statusTone, type BadgeTone } from '@unigate/shared';

export function Badge({ tone = 'neutral', children }: { tone?: BadgeTone; children: ReactNode }) {
  return <span className={`badge-${tone}`}>{children}</span>;
}
export function StatusBadge({ status, label }: { status: string; label?: string }) {
  return <Badge tone={statusTone(status)}>{label ?? status.replace(/_/g, ' ')}</Badge>;
}
export function Alert({ tone = 'info', children }: { tone?: 'info' | 'success' | 'warning' | 'danger'; children: ReactNode }) {
  return <div role={tone === 'danger' ? 'alert' : 'status'} className={`alert-${tone}`}>{children}</div>;
}
export function Spinner({ label = 'Loading' }: { label?: string }) {
  return <span role="status" aria-label={label} className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-current border-r-transparent" />;
}
export function PageTitle({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
      <div>
        <h1 className="font-heading text-[22px] font-bold leading-tight text-ink sm:text-[32px]">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-muted">{subtitle}</p>}
      </div>
      {actions}
    </div>
  );
}
export function Stat({ label, value, hint, tone }: { label: string; value: ReactNode; hint?: string; tone?: 'default' | 'success' | 'warning' }) {
  const color = tone === 'success' ? 'text-success' : tone === 'warning' ? 'text-warning' : 'text-primary';
  return (
    <div className="card !p-4">
      <p className="text-xs font-medium uppercase tracking-wide text-muted">{label}</p>
      <p className={`mt-1 font-heading text-2xl font-bold ${color}`}>{value}</p>
      {hint && <p className="mt-0.5 text-xs text-muted">{hint}</p>}
    </div>
  );
}
export function Pipeline({ steps, current, labels }: { steps: readonly string[]; current: string; labels: Record<string, string> }) {
  const idx = steps.indexOf(current);
  return (
    <ol className="flex flex-wrap gap-2" aria-label="Progress">
      {steps.map((s, i) => {
        const done = idx >= 0 && i < idx, active = i === idx;
        return (
          <li key={s} aria-current={active ? 'step' : undefined}
            className={`rounded-full px-3 py-1 text-xs font-semibold ${active ? 'bg-primary text-white' : done ? 'bg-success-soft text-success' : 'bg-slate-100 text-slate-500'}`}>
            {done ? '✓ ' : ''}{labels[s] ?? s}
          </li>
        );
      })}
    </ol>
  );
}
