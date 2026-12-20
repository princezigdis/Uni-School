'use client';
import { useRef, useState } from 'react';
import imageCompression from 'browser-image-compression';
import type { FormField, UploadedFileRef } from '@unigate/shared';

export type Uploader = (field: FormField, file: File) => Promise<UploadedFileRef>;

const fmt = (b: number) => (b >= 1048576 ? `${(b / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);

/** Compress phone photos in the browser before upload; PDFs pass through unchanged. */
export async function prepareUploadFile(file: File, docKey: string, maxSizeMB?: number): Promise<File> {
  if (file.type === 'application/pdf') return file;
  const passport = docKey === 'passport';
  const target = Math.min(maxSizeMB ? maxSizeMB * 0.9 : 99, passport ? 0.45 : 1.5);
  const out = await imageCompression(file, {
    maxSizeMB: target, maxWidthOrHeight: passport ? 900 : 1800, useWebWorker: true, fileType: 'image/jpeg',
  });
  return new File([out], file.name.replace(/\.\w+$/, '') + '.jpg', { type: 'image/jpeg' });
}

export function FileField({ field, value, onChange, upload, disabled }: {
  field: FormField; value: UploadedFileRef | null | undefined; onChange: (v: UploadedFileRef | null) => void;
  upload?: Uploader; disabled?: boolean;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const camRef = useRef<HTMLInputElement>(null);
  const [state, setState] = useState<'idle' | 'compressing' | 'uploading' | 'error'>('idle');
  const [note, setNote] = useState<string>('');
  const [preview, setPreview] = useState<string | null>(null);
  const mimes = field.validation?.allowedMime ?? ['application/pdf', 'image/jpeg', 'image/png'];
  const maxMB = field.validation?.maxSizeMB ?? 2;
  const imageAllowed = mimes.some((m) => m.startsWith('image/'));
  const busy = state === 'compressing' || state === 'uploading';

  async function handle(file: File | undefined) {
    if (!file) return;
    setNote('');
    if (!mimes.includes(file.type) && !(file.type.startsWith('image/') && imageAllowed)) {
      setState('error'); setNote(`Not allowed. Use: ${mimes.map((m) => m.split('/')[1]).join(', ')}.`); return;
    }
    try {
      setState('compressing');
      const ready = await prepareUploadFile(file, field.field_key, maxMB);
      if (ready.size > maxMB * 1024 * 1024) { setState('error'); setNote(`File is still larger than ${maxMB} MB. Try a smaller file.`); return; }
      if (ready !== file) setNote(`Compressed ${fmt(file.size)} → ${fmt(ready.size)}`);
      if (ready.type.startsWith('image/')) setPreview(URL.createObjectURL(ready));
      if (!upload) throw new Error('Uploads are not available here.');
      setState('uploading');
      const ref = await upload(field, ready);
      onChange(ref); setState('idle');
    } catch (e: any) {
      setState('error'); setNote(e?.message || 'Upload failed. Check your connection and try again.');
    } finally {
      if (inputRef.current) inputRef.current.value = '';
      if (camRef.current) camRef.current.value = '';
    }
  }

  return (
    <div className="rounded-card border border-dashed border-line bg-canvas p-3">
      {value?.path ? (
        <div className="flex items-center gap-3">
          {preview
            // eslint-disable-next-line @next/next/no-img-element
            ? <img src={preview} alt="" className="h-14 w-14 rounded-ctl object-cover" />
            : <div className="flex h-14 w-14 items-center justify-center rounded-ctl bg-accent-soft text-xs font-bold text-primary">{value.mime === 'application/pdf' ? 'PDF' : 'IMG'}</div>}
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-ink">{value.name}</p>
            <p className="text-xs text-success">Uploaded · {fmt(value.size)}</p>
            {note && <p className="text-xs text-muted">{note}</p>}
          </div>
          {!disabled && <button type="button" className="btn-outline btn-sm" onClick={() => { setPreview(null); setNote(''); inputRef.current?.click(); }}>Replace</button>}
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" className="btn-outline btn-sm" disabled={disabled || busy} onClick={() => inputRef.current?.click()}>Choose file</button>
          {imageAllowed && <button type="button" className="btn-outline btn-sm" disabled={disabled || busy} onClick={() => camRef.current?.click()}>Use camera</button>}
          <span className="text-xs text-muted">{mimes.map((m) => m.split('/')[1].toUpperCase()).join(' / ')} · max {maxMB} MB</span>
        </div>
      )}
      <input ref={inputRef} type="file" className="hidden" accept={mimes.join(',')} onChange={(e) => handle(e.target.files?.[0])} />
      <input ref={camRef} type="file" className="hidden" accept="image/*" capture={field.field_key === 'passport' ? 'user' : 'environment'} onChange={(e) => handle(e.target.files?.[0])} />
      {busy && <p className="mt-2 text-xs text-muted" role="status">{state === 'compressing' ? 'Compressing photo…' : 'Uploading…'}</p>}
      {state === 'error' && <p className="mt-2 text-xs font-medium text-danger" role="alert">{note}</p>}
      {state === 'idle' && !value?.path && note && <p className="mt-2 text-xs text-muted">{note}</p>}
    </div>
  );
}
