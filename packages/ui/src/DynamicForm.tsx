'use client';
import type { FormField, UploadedFileRef } from '@unigate/shared';
import { isVisible } from '@unigate/shared';
import { FileField, type Uploader } from './FileField';

export interface DynamicFormProps {
  fields: FormField[];
  data: Record<string, any>;
  onChange: (key: string, value: any) => void;
  errors?: Record<string, string>;
  upload?: Uploader;
  disabled?: boolean;
  idPrefix?: string;
}

export function DynamicForm({ fields, data, onChange, errors = {}, upload, disabled, idPrefix = 'f' }: DynamicFormProps) {
  return (
    <div className="space-y-4">
      {fields.filter((f) => isVisible(f, data)).map((f) => {
        const id = `${idPrefix}-${f.field_key}`;
        const err = errors[f.field_key];
        const v = data[f.field_key];
        const common = { id, disabled, 'aria-invalid': !!err, 'aria-describedby': err ? `${id}-err` : undefined } as const;
        const cls = `input ${err ? 'input-error' : ''}`;
        return (
          <div key={f.field_key}>
            {f.type !== 'checkbox' && <label htmlFor={id} className="label">{f.label}{f.required && <span className="text-danger"> *</span>}</label>}
            {f.type === 'text' && <input {...common} className={cls} type="text" value={v ?? ''} placeholder={f.placeholder} onChange={(e) => onChange(f.field_key, e.target.value)} />}
            {f.type === 'textarea' && <textarea {...common} className={cls} rows={3} value={v ?? ''} placeholder={f.placeholder} onChange={(e) => onChange(f.field_key, e.target.value)} />}
            {f.type === 'number' && <input {...common} className={cls} type="number" inputMode="decimal" min={f.validation?.min} max={f.validation?.max} step={f.validation?.step ?? 'any'} value={v ?? ''} placeholder={f.placeholder} onChange={(e) => onChange(f.field_key, e.target.value === '' ? '' : Number(e.target.value))} />}
            {f.type === 'date' && <input {...common} className={cls} type="date" min={f.validation?.minDate} max={f.validation?.maxDate} value={v ?? ''} onChange={(e) => onChange(f.field_key, e.target.value)} />}
            {f.type === 'select' && (
              <select {...common} className={cls} value={v ?? ''} onChange={(e) => onChange(f.field_key, e.target.value)}>
                <option value="">Select…</option>
                {(f.options ?? []).map((o) => <option key={o} value={o}>{o}</option>)}
              </select>
            )}
            {f.type === 'radio' && (
              <div role="radiogroup" aria-label={f.label} className="flex flex-wrap gap-3">
                {(f.options ?? []).map((o) => (
                  <label key={o} className="flex min-h-[44px] items-center gap-2 text-sm">
                    <input type="radio" name={id} checked={v === o} disabled={disabled} onChange={() => onChange(f.field_key, o)} /> {o}
                  </label>
                ))}
              </div>
            )}
            {f.type === 'checkbox' && (
              <label className="flex min-h-[44px] items-start gap-2 text-sm">
                <input id={id} type="checkbox" className="mt-1" checked={v === true} disabled={disabled} onChange={(e) => onChange(f.field_key, e.target.checked)} />
                <span>{f.label}{f.required && <span className="text-danger"> *</span>}</span>
              </label>
            )}
            {f.type === 'file' && <FileField field={f} value={v as UploadedFileRef | undefined} upload={upload} disabled={disabled} onChange={(ref) => onChange(f.field_key, ref)} />}
            {f.type === 'repeater' && <Repeater field={f} rows={Array.isArray(v) ? v : []} onChange={(rows) => onChange(f.field_key, rows)} disabled={disabled} upload={upload} idPrefix={id} />}
            {f.help && <p className="hint">{f.help}</p>}
            {err && <p id={`${id}-err`} className="field-error">{err}</p>}
          </div>
        );
      })}
    </div>
  );
}

function Repeater({ field, rows, onChange, disabled, upload, idPrefix }: {
  field: FormField; rows: Record<string, any>[]; onChange: (rows: Record<string, any>[]) => void;
  disabled?: boolean; upload?: Uploader; idPrefix: string;
}) {
  const max = field.validation?.maxRows ?? 20;
  const min = field.validation?.minRows ?? (field.required ? 1 : 0);
  const blank = () => ({});
  return (
    <div className="space-y-3">
      {rows.map((row, i) => (
        <div key={i} className="rounded-card border border-line bg-canvas p-3">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-muted">#{i + 1}</span>
            {!disabled && rows.length > min && <button type="button" className="text-xs font-semibold text-danger" onClick={() => onChange(rows.filter((_, j) => j !== i))}>Remove</button>}
          </div>
          <DynamicForm fields={field.fields ?? []} data={row} idPrefix={`${idPrefix}-${i}`} disabled={disabled} upload={upload}
            onChange={(k, val) => onChange(rows.map((r, j) => (j === i ? { ...r, [k]: val } : r)))} />
        </div>
      ))}
      {!disabled && rows.length < max && <button type="button" className="btn-outline btn-sm" onClick={() => onChange([...rows, blank()])}>+ Add {rows.length ? 'another' : 'entry'}</button>}
    </div>
  );
}
