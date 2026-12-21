import test from 'node:test';
import assert from 'node:assert/strict';
import { checkEligibility } from './eligibility.ts';
import { computeCharge } from './money.ts';
import { validateField, validateSchemaShape } from './formschema.ts';
import { csvEscape } from './utils.ts';

const utme = { min_utme_score: 200, olevel: { min_credits: 5, required: ['English Language', 'Mathematics'], max_sittings: 2 } };
const subj = (pairs: [string, string][]) => pairs.map(([subject, grade]) => ({ subject, grade }));

test('UTME green when score and credits are fine', () => {
  const r = checkEligibility('UTME', utme, { utme_score: 230, olevel: [subj([['English Language', 'B3'], ['Mathematics', 'C4'], ['Physics', 'C6'], ['Chemistry', 'B2'], ['Biology', 'A1']])] });
  assert.equal(r.verdict, 'green');
});
test('UTME red when score too low', () => {
  const r = checkEligibility('UTME', utme, { utme_score: 150, olevel: [subj([['English Language', 'B3'], ['Mathematics', 'C4'], ['Physics', 'C6'], ['Chemistry', 'B2'], ['Biology', 'A1']])] });
  assert.equal(r.verdict, 'red');
});
test('UTME red when Maths only a pass', () => {
  const r = checkEligibility('UTME', utme, { utme_score: 230, olevel: [subj([['English Language', 'B3'], ['Mathematics', 'D7'], ['Physics', 'C6'], ['Chemistry', 'B2'], ['Biology', 'A1'], ['Economics', 'C5']])] });
  assert.equal(r.verdict, 'red');
});
test('UTME merges credits across two sittings', () => {
  const r = checkEligibility('UTME', utme, { utme_score: 230, olevel: [subj([['English Language', 'D7'], ['Mathematics', 'C4'], ['Physics', 'C6']]), subj([['English Language', 'C5'], ['Chemistry', 'B2'], ['Biology', 'A1']])] });
  assert.equal(r.verdict, 'green');
});
test('amber when inputs are missing', () => {
  assert.equal(checkEligibility('UTME', utme, {}).verdict, 'amber');
});
test('PG: HND rejected when programme does not accept it', () => {
  const r = checkEligibility('PG_MSC', { min_degree_class: 'Second Class Lower' }, { degree_class: 'HND Upper Credit' });
  assert.equal(r.verdict, 'red');
});
test('PGD accepts HND lower credit', () => {
  const r = checkEligibility('PG_PGD', { min_degree_class: 'Third Class', hnd_min_class: 'Lower Credit' }, { degree_class: 'HND Lower Credit' });
  assert.notEqual(r.verdict, 'red');
});
test('PHD CGPA conversion from 5.0 scale', () => {
  const req = { min_cgpa: 3.5, cgpa_scale: 4 };
  assert.equal(checkEligibility('PG_PHD', req, { cgpa: 4.0, cgpa_scale: 5 }).verdict, 'red');
  assert.notEqual(checkEligibility('PG_PHD', req, { cgpa: 4.6, cgpa_scale: 5 }).verdict, 'red');
});
test('gateway fee gross-up nets the base amount', () => {
  const c = computeCharge(4_000_000, true);
  const fee = Math.min(Math.round(c.totalKobo * 0.015) + 10_000, 200_000);
  assert.equal(c.totalKobo - fee, 4_000_000);
  assert.deepEqual(computeCharge(4_000_000, false), { baseKobo: 4_000_000, feeKobo: 0, totalKobo: 4_000_000 });
});
test('fee is capped', () => {
  assert.equal(computeCharge(50_000_000, true).feeKobo, 200_000);
});
test('repeater validation', () => {
  const f: any = { field_key: 'r', label: 'Refs', type: 'repeater', required: true, validation: { minRows: 2 }, fields: [{ field_key: 'n', label: 'Name', type: 'text', required: true }] };
  assert.ok(validateField(f, [{ n: 'a' }]));
  assert.equal(validateField(f, [{ n: 'a' }, { n: 'b' }]), null);
  assert.ok(validateField(f, [{ n: 'a' }, { n: '' }]));
});
test('schema shape validator catches duplicates', () => {
  const s = { steps: [{ title: 'x', fields: [{ field_key: 'a', label: 'A', type: 'text' }, { field_key: 'a', label: 'B', type: 'text' }] }] };
  assert.ok(validateSchemaShape(s));
});
test('csv neutralises formulas', () => {
  assert.equal(csvEscape('=SUM(A1)'), "'=SUM(A1)");
});

test('not eligible gives advice; eligible gives none; wording is stable', () => {
  const phd = { min_cgpa: 4.0, cgpa_scale: 5 };
  const a = checkEligibility('PG_PHD', phd, { cgpa: 3.2, cgpa_scale: 5 });
  const b = checkEligibility('PG_PHD', phd, { cgpa: 3.2, cgpa_scale: 5 });
  assert.equal(a.verdict, 'red');
  assert.ok(a.advice.length >= 3);
  assert.deepEqual(a.advice, b.advice);
  const ok = checkEligibility('PG_PHD', phd, { cgpa: 4.5, cgpa_scale: 5 });
  assert.equal(ok.advice.length, 0);
});
