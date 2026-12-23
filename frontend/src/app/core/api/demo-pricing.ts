// The money rules of SPEC.md 5.6 for DemoBookingApi, the same as backend/booking/pricing.py (F-PRICE-03, NF-PRICE-01).
// Amounts are whole minor units held as BigInt, so no float is involved and every division is exact. Rounding is half
// up, once at the end of each step. Text is built from the integer parts (T-FE-014).
export const STUDIO_CURRENCY = 'SGD';
export const MINOR_UNITS = { SGD: 2, USD: 2, EUR: 2, GBP: 2, JPY: 0 } as const;
export type DisplayCurrency = keyof typeof MINOR_UNITS;
export const CURRENCIES = Object.keys(MINOR_UNITS) as DisplayCurrency[];
export const isCurrency = (value: unknown): value is DisplayCurrency => typeof value === 'string' && (CURRENCIES as string[]).includes(value);

const scale = (digits: number): bigint => 10n ** BigInt(digits);
const STUDIO_DIGITS = MINOR_UNITS[STUDIO_CURRENCY];

/** "85.00" with 2 digits is 8500n. The text must be a plain decimal with at most `digits` decimals. */
export function parseUnits(text: string, digits: number): bigint {
  const [whole, fraction = ''] = text.split('.');
  return BigInt(whole + (fraction + '0'.repeat(digits)).slice(0, digits));
}

/** 8500n with 2 digits is "85.00"; with 0 digits it is the integer text. */
export function unitsText(units: bigint, digits: number): string {
  if (digits === 0) return units.toString();
  const one = scale(digits);
  return `${units / one}.${((units % one) + one).toString().slice(1)}`;
}

const divideHalfUp = (numerator: bigint, denominator: bigint): bigint => (2n * numerator + denominator) / (2n * denominator);

export interface Breakdown {
  unit: bigint;
  subtotal: bigint;
  discount: bigint;
  total: bigint;
}

export interface PricingCode {
  kind: 'percentage' | 'fixed';
  value: string;
}

/** Steps 1 to 3 in SGD cents: subtotal, discount (percentage rounded once, fixed capped at the subtotal), total never below zero. */
export function breakdown(unitPrice: string, participants: number, code: PricingCode | null): Breakdown {
  const unit = parseUnits(unitPrice, STUDIO_DIGITS);
  const subtotal = unit * BigInt(participants);
  let discount = 0n;
  if (code) {
    const value = parseUnits(code.value, STUDIO_DIGITS);
    discount = code.kind === 'percentage' ? divideHalfUp(subtotal * value, 10_000n) : value < subtotal ? value : subtotal;
  }
  return { unit, subtotal, discount, total: subtotal - discount };
}

/** Step 4, display only: SGD cents times the rate (4 decimals), rounded to the minor unit of the display currency. */
export function convert(totalCents: bigint, rate: string, currency: DisplayCurrency): bigint {
  const rateUnits = parseUnits(rate, 4);
  return divideHalfUp(totalCents * rateUnits * scale(MINOR_UNITS[currency]), scale(STUDIO_DIGITS + 4));
}

export const sgdText = (cents: bigint): string => unitsText(cents, STUDIO_DIGITS);
export const convertedText = (units: bigint, currency: DisplayCurrency): string => unitsText(units, MINOR_UNITS[currency]);
