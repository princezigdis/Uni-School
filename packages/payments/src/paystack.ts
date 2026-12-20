import crypto from 'node:crypto';

const BASE = 'https://api.paystack.co';

function secret(): string {
  const key = process.env.PAYSTACK_SECRET_KEY;
  if (!key) throw new Error('PAYSTACK_SECRET_KEY is not set');
  return key;
}

/** Paystack signs webhooks with HMAC-SHA512 of the raw body using your secret key. */
export function verifyPaystackSignature(rawBody: string, signatureHeader: string | null): boolean {
  const key = process.env.PAYSTACK_WEBHOOK_SECRET || process.env.PAYSTACK_SECRET_KEY;
  if (!key || !signatureHeader) return false;
  const computed = crypto.createHmac('sha512', key).update(rawBody, 'utf8').digest('hex');
  const a = Buffer.from(signatureHeader, 'utf8');
  const b = Buffer.from(computed, 'utf8');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export interface InitializeInput {
  email: string;
  amountKobo: number;
  reference: string;
  callbackUrl: string;
  metadata?: Record<string, unknown>;
  channels?: ('card' | 'bank' | 'ussd' | 'bank_transfer' | 'mobile_money' | 'qr')[];
}

export async function initializeTransaction(input: InitializeInput): Promise<{ authorization_url: string; access_code: string; reference: string }> {
  const res = await fetch(`${BASE}/transaction/initialize`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${secret()}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: input.email,
      amount: input.amountKobo,
      currency: 'NGN',
      reference: input.reference,
      callback_url: input.callbackUrl,
      metadata: input.metadata ?? {},
      channels: input.channels,
    }),
  });
  const json: any = await res.json().catch(() => ({}));
  if (!res.ok || !json.status) throw new Error(json.message || `Paystack initialize failed (${res.status})`);
  return json.data;
}

export interface PaystackTransaction {
  status: string; reference: string; amount: number; currency: string;
  channel?: string; paid_at?: string; [k: string]: unknown;
}

export async function verifyTransaction(reference: string): Promise<PaystackTransaction> {
  const res = await fetch(`${BASE}/transaction/verify/${encodeURIComponent(reference)}`, {
    headers: { Authorization: `Bearer ${secret()}` },
    cache: 'no-store',
  });
  const json: any = await res.json().catch(() => ({}));
  if (!res.ok || !json.status) throw new Error(json.message || `Paystack verify failed (${res.status})`);
  return json.data;
}
