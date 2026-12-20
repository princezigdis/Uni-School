import type { FormField, FormStep } from './types';

export type FormData = Record<string, any>;

export function isVisible(field: FormField, data: FormData): boolean {
  if (!field.show_if) return true;
  return data?.[field.show_if.field] === field.show_if.equals;
}

function isEmpty(v: unknown): boolean {
  return v === undefined || v === null || v === '' || (Array.isArray(v) && v.length === 0);
}

/** Returns an error message, or null if valid. Recurses into repeaters. */
export function validateField(field: FormField, value: any, data: FormData = {}): string | null {
  if (!isVisible(field, data)) return null;
  const v = field.validation ?? {};

  if (field.type === 'file') {
    const present = value && typeof value === 'object' && value.path;
    return field.required && !present ? `${field.label} is required.` : null;
  }
  if (field.type === 'checkbox') {
    return field.required && value !== true ? `${field.label} must be ticked.` : null;
  }
  if (field.type === 'repeater') {
    const rows: any[] = Array.isArray(value) ? value : [];
    if (field.required && rows.length === 0) return `${field.label}: add at least one entry.`;
    if (v.minRows && rows.length < v.minRows) return `${field.label}: at least ${v.minRows} ${v.minRows === 1 ? 'entry is' : 'entries are'} needed.`;
    if (v.maxRows && rows.length > v.maxRows) return `${field.label}: no more than ${v.maxRows} entries.`;
    for (let i = 0; i < rows.length; i++) {
      for (const child of field.fields ?? []) {
        const err = validateField(child, rows[i]?.[child.field_key], rows[i] ?? {});
        if (err) return `${field.label} #${i + 1}: ${err}`;
      }
    }
    return null;
  }

  if (isEmpty(value)) return field.required ? `${field.label} is required.` : null;

  if (field.type === 'number') {
    const n = Number(value);
    if (Number.isNaN(n)) return `${field.label} must be a number.`;
    if (v.min !== undefined && n < v.min) return `${field.label} must be at least ${v.min}.`;
    if (v.max !== undefined && n > v.max) return `${field.label} must be at most ${v.max}.`;
    return null;
  }
  if (field.type === 'date') {
    if (Number.isNaN(Date.parse(String(value)))) return `${field.label} must be a valid date.`;
    if (v.minDate && String(value) < v.minDate) return `${field.label} is too early.`;
    if (v.maxDate && String(value) > v.maxDate) return `${field.label} is too late.`;
    return null;
  }
  if (field.type === 'select' || field.type === 'radio') {
    if (field.options && !field.options.includes(String(value))) return `${field.label}: choose a valid option.`;
    return null;
  }
  const s = String(value);
  if (v.minLength && s.length < v.minLength) return `${field.label} must be at least ${v.minLength} characters.`;
  if (v.maxLength && s.length > v.maxLength) return `${field.label} must be at most ${v.maxLength} characters.`;
  if (v.pattern) {
    try { if (!new RegExp(v.pattern).test(s)) return `${field.label} is not in the expected format.`; } catch { /* bad admin regex: ignore */ }
  }
  return null;
}

export function validateStep(step: FormStep, data: FormData): Record<string, string> {
  const errors: Record<string, string> = {};
  for (const f of step.fields) {
    const err = validateField(f, data[f.field_key], data);
    if (err) errors[f.field_key] = err;
  }
  return errors;
}

export function validateAll(steps: FormStep[], data: FormData): Record<string, string> {
  return steps.reduce((acc, s) => ({ ...acc, ...validateStep(s, data) }), {} as Record<string, string>);
}

/** Collect every uploaded file reference in the form data, keyed by doc type. */
export function collectFileFields(steps: FormStep[]): FormField[] {
  return steps.flatMap((s) => s.fields.filter((f) => f.type === 'file'));
}

/** Structural check for the admin form builder. */
export function validateSchemaShape(schema: any): string | null {
  if (!schema || !Array.isArray(schema.steps) || schema.steps.length === 0) return 'Schema needs at least one step.';
  const seen = new Set<string>();
  const types = new Set(['text', 'textarea', 'number', 'date', 'select', 'radio', 'checkbox', 'file', 'repeater']);
  const walk = (fields: any[], path: string): string | null => {
    if (!Array.isArray(fields)) return `${path}: fields must be a list.`;
    const local = new Set<string>();
    for (const f of fields) {
      if (!f?.field_key || !/^[a-z][a-z0-9_]*$/.test(f.field_key)) return `${path}: field_key "${f?.field_key}" must be lowercase letters, digits and underscores.`;
      if (local.has(f.field_key)) return `${path}: duplicate field_key "${f.field_key}".`;
      local.add(f.field_key);
      if (!f.label) return `${path}.${f.field_key}: label is required.`;
      if (!types.has(f.type)) return `${path}.${f.field_key}: unknown type "${f.type}".`;
      if ((f.type === 'select' || f.type === 'radio') && (!Array.isArray(f.options) || f.options.length === 0)) return `${path}.${f.field_key}: options are required.`;
      if (f.type === 'repeater') { const e = walk(f.fields, `${path}.${f.field_key}`); if (e) return e; }
    }
    return null;
  };
  for (const [i, step] of schema.steps.entries()) {
    if (!step.title) return `Step ${i + 1} needs a title.`;
    const e = walk(step.fields, `Step ${i + 1}`); if (e) return e;
    for (const f of step.fields) { if (seen.has(f.field_key)) return `Field "${f.field_key}" appears in more than one step.`; seen.add(f.field_key); }
  }
  return null;
}
