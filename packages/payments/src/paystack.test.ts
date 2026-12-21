import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { verifyPaystackSignature } from './paystack.ts';
import { settlePayment } from './settle.ts';

process.env.PAYSTACK_SECRET_KEY = 'sk_test_unit';
const sign = (b: string) => crypto.createHmac('sha512', 'sk_test_unit').update(b).digest('hex');

test('accepts a valid signature, rejects tampering and missing headers', () => {
  const body = JSON.stringify({ event: 'charge.success' });
  assert.equal(verifyPaystackSignature(body, sign(body)), true);
  assert.equal(verifyPaystackSignature(body + ' ', sign(body)), false);
  assert.equal(verifyPaystackSignature(body, null), false);
  assert.equal(verifyPaystackSignature(body, 'short'), false);
});

// Tiny in-memory fake of the query builder used by settlePayment
function fakeAdmin(payment: any) {
  const log: any[] = [];
  const from = (table: string) => {
    const state: any = { table, filters: {} as any };
    const api: any = {
      select: () => api,
      eq: (k: string, v: any) => { state.filters[k] = v; return api; },
      neq: () => api,
      single: async () => ({ data: table === 'applications' ? { id: 'a1', ref_number: 'APP-2026-000001', form_data: {} } : payment }),
      maybeSingle: async () => ({ data: table === 'payments' ? payment : null }),
      update: (v: any) => { state.update = v; log.push({ table, update: v }); const chain: any = { eq: () => chain, neq: () => chain, in: () => chain, select: async () => ({ data: payment.status === 'success' ? [] : [{ id: 'p1' }] }), then: (r: any) => r({}) }; return chain; },
      insert: async (v: any) => { log.push({ table, insert: v }); return { data: null }; },
    };
    return api;
  };
  return { admin: { from }, log };
}

test('settle rejects an amount mismatch and does not mark the application paid', async () => {
  const { admin, log } = fakeAdmin({ id: 'p1', status: 'pending', amount_kobo: 200000, currency: 'NGN', entity_type: 'application', entity_id: 'a1', user_id: 'u1' });
  const r = await settlePayment(admin, { status: 'success', reference: 'R1', amount: 100, currency: 'NGN' });
  assert.equal(r.status, 'amount_mismatch');
  assert.equal(log.some((l) => l.table === 'applications'), false);
});
test('settle is idempotent for already-successful payments', async () => {
  const { admin } = fakeAdmin({ id: 'p1', status: 'success', amount_kobo: 200000, currency: 'NGN', entity_type: 'application', entity_id: 'a1', user_id: 'u1' });
  const r = await settlePayment(admin, { status: 'success', reference: 'R1', amount: 200000, currency: 'NGN' });
  assert.equal(r.status, 'already_settled');
});
test('settle marks the application paid and waiting for the form when amount matches', async () => {
  const { admin, log } = fakeAdmin({ id: 'p1', status: 'pending', amount_kobo: 200000, currency: 'NGN', entity_type: 'application', entity_id: 'a1', user_id: 'u1' });
  const r = await settlePayment(admin, { status: 'success', reference: 'R1', amount: 200000, currency: 'NGN' });
  assert.equal(r.status, 'settled');
  assert.ok(log.some((l) => l.table === 'applications' && l.update?.status === 'form_pending'));
});

test('settle accepts a payment where Paystack added its fee on top of our price', async () => {
  const { admin } = fakeAdmin({ id: 'p1', status: 'pending', amount_kobo: 1000000, currency: 'NGN', entity_type: 'slip', entity_id: 'a1', user_id: null });
  const r = await settlePayment(admin, { status: 'success', reference: 'R2', amount: 1025381, fees: 25381, requested_amount: 1000000, currency: 'NGN' } as any);
  assert.notEqual(r.status, 'amount_mismatch');
});
