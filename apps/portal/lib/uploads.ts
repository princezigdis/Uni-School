import 'server-only';
import { RECORD_SERVICES, extFromMime, safeFileName, type FormField, type FormSchema } from '@unigate/shared';
import { createAdminClient } from './supabase/admin';

export const BUCKET = 'unigate-documents-private';
export const EDITABLE_APP = ['draft', 'awaiting_payment', 'form_pending', 'action_required'];

export interface UploadRule { allowedMime: string[]; maxBytes: number }

export function buildPath(category: string, ref: string, docType: string, mime: string): string {
  const env = process.env.VERCEL_ENV ?? process.env.NODE_ENV ?? 'dev';
  return `${env}/${category}/${new Date().getFullYear()}/${ref}/${docType}_${Date.now()}.${extFromMime(mime)}`;
}

export function ruleFromField(f: FormField): UploadRule {
  return { allowedMime: f.validation?.allowedMime ?? ['application/pdf', 'image/jpeg', 'image/png'], maxBytes: Math.round((f.validation?.maxSizeMB ?? 2) * 1024 * 1024) };
}
export const RECORD_RULE: UploadRule = { allowedMime: ['application/pdf', 'image/jpeg', 'image/png'], maxBytes: 2 * 1024 * 1024 };

export function recordDocTypes(serviceCode: string): string[] {
  const s = RECORD_SERVICES.find((x) => x.code === serviceCode);
  return [...(s?.uploads.map((u) => u.key) ?? []), 'name_change_affidavit'];
}

export function schemaFileField(schema: FormSchema | null, docType: string): FormField | undefined {
  return schema?.steps.flatMap((s) => s.fields).find((f) => f.type === 'file' && f.field_key === docType);
}

export async function signedViewUrl(path: string, seconds = 300): Promise<string | null> {
  const { data } = await createAdminClient().storage.from(BUCKET).createSignedUrl(path, seconds);
  return data?.signedUrl ?? null;
}

export { safeFileName };
