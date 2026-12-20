export const nairaToKobo = (naira: number): number => Math.round(Number(naira) * 100);
export const koboToNaira = (kobo: number | string | bigint): number => Number(kobo) / 100;

export function formatNaira(naira: number): string {
  return new Intl.NumberFormat('en-NG', { style: 'currency', currency: 'NGN', maximumFractionDigits: 2, minimumFractionDigits: naira % 1 === 0 ? 0 : 2 }).format(naira);
}
export const formatKobo = (kobo: number | string | bigint): string => formatNaira(koboToNaira(kobo));

// Paystack local pricing: 1.5% + NGN100 (waived under NGN2,500), capped at NGN2,000.
const PCT = 0.015, FLAT_KOBO = 10_000, FLAT_THRESHOLD_KOBO = 250_000, CAP_KOBO = 200_000;
const gatewayFeeKobo = (chargeKobo: number) =>
  Math.min(Math.round(chargeKobo * PCT) + (chargeKobo >= FLAT_THRESHOLD_KOBO ? FLAT_KOBO : 0), CAP_KOBO);

export interface Charge { baseKobo: number; feeKobo: number; totalKobo: number }

/** What to charge so the institution nets `baseKobo` when the fee is passed to the applicant. */
export function computeCharge(baseKobo: number, passFee: boolean): Charge {
  if (!passFee || baseKobo <= 0) return { baseKobo, feeKobo: 0, totalKobo: baseKobo };
  let total = baseKobo;
  for (let i = 0; i < 8; i++) total = baseKobo + gatewayFeeKobo(total);
  return { baseKobo, feeKobo: total - baseKobo, totalKobo: total };
}
