export function randomCode(len = 6): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = new Uint8Array(len);
  globalThis.crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => alphabet[b % alphabet.length]).join('');
}
export function paymentReference(kind: 'APP' | 'REC' | 'EDIT' | 'SLIP' | 'RCPT'): string {
  return `PAY-${kind}-${new Date().getFullYear()}-${randomCode(8)}`;
}
export const normaliseSurname = (s: string) => s.trim().toLowerCase();
export const isValidRef = (s: string) => /^(APP|REC)-\d{4}-\d{4,8}$/.test(s.trim().toUpperCase());

export function safeFileName(name: string): string {
  return name.normalize('NFKD').replace(/[^\w.\-]+/g, '_').replace(/_+/g, '_').slice(0, 80) || 'file';
}
export function extFromMime(mime: string): string {
  return ({ 'image/jpeg': 'jpg', 'image/png': 'png', 'application/pdf': 'pdf', 'image/webp': 'webp' } as Record<string, string>)[mime] ?? 'bin';
}
export function clampColor(c: string | null | undefined, fallback: string): string {
  return c && /^#[0-9a-fA-F]{6}$/.test(c) ? c : fallback;
}
/** Allow only simple font family names so admin input cannot break out of CSS or a URL. */
export function safeFontName(f: string | null | undefined, fallback: string): string {
  return f && /^[A-Za-z0-9 ]{2,40}$/.test(f) ? f : fallback;
}
export function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
}
export function csvEscape(v: unknown): string {
  const s = v === null || v === undefined ? '' : typeof v === 'object' ? JSON.stringify(v) : String(v);
  // Neutralise spreadsheet formula injection
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}
export function toCsv(rows: Record<string, unknown>[], columns?: string[]): string {
  const cols = columns ?? Array.from(new Set(rows.flatMap((r) => Object.keys(r))));
  return [cols.join(','), ...rows.map((r) => cols.map((c) => csvEscape(r[c])).join(','))].join('\n');
}
