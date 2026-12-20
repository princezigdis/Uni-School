'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { FileField } from '@unigate/ui';
import type { FormField, UploadedFileRef } from '@unigate/shared';
import { createClient } from '@/lib/supabase/client';

/** Upload / replace one document for an application or a records request. */
export function DocUploader({ kind, refNo, docType, label, required, existing, allowedMime, maxSizeMB, note }: {
  kind: 'application' | 'record'; refNo: string; docType: string; label: string; required?: boolean;
  existing?: { name: string; size: number; mime: string; path: string } | null;
  allowedMime?: string[]; maxSizeMB?: number; note?: string | null;
}) {
  const router = useRouter();
  const [value, setValue] = useState<UploadedFileRef | null>(existing ? { ...existing } : null);
  const field: FormField = { field_key: docType, label, type: 'file', required, validation: { allowedMime: allowedMime ?? ['application/pdf', 'image/jpeg', 'image/png'], maxSizeMB: maxSizeMB ?? 2 } };
  async function upload(f: FormField, file: File): Promise<UploadedFileRef> {
    const pre = await fetch('/api/uploads/presign', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ kind, ref: refNo, doc_type: docType, mime: file.type, size: file.size }) });
    const p = await pre.json(); if (!pre.ok) throw new Error(p.error ?? 'Upload failed.');
    const { error } = await createClient().storage.from('unigate-documents-private').uploadToSignedUrl(p.path, p.token, file, { contentType: file.type });
    if (error) throw new Error('Upload failed. Check your connection and try again.');
    const conf = await fetch('/api/uploads/confirm', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ kind, ref: refNo, doc_type: docType, path: p.path, filename: file.name }) });
    const c = await conf.json(); if (!conf.ok) throw new Error(c.error ?? 'Upload failed.');
    return c as UploadedFileRef;
  }
  return (
    <div>
      <p className="label">{label}{required && <span className="text-danger"> *</span>}</p>
      {note && <p className="mb-1 rounded-ctl bg-danger-soft px-3 py-2 text-sm text-danger">Staff note: {note}</p>}
      <FileField field={field} value={value} upload={upload} onChange={(v) => { setValue(v); router.refresh(); }} />
    </div>
  );
}
