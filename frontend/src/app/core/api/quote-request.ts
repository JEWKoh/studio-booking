import { ApiError, FieldError } from './api-error';
import { SAFE_NAME, isSlug } from './class-query';
import { DisplayCurrency, isCurrency, parseUnits } from './demo-pricing';

// The request rules of SPEC.md 5.5 for the quote and apply-code calls, the same as backend/booking/quote.py. DemoBookingApi
// refuses what Django refuses. Check order of SPEC.md 5.3: fields (E_VALIDATION), class, discount, shown_total.
export const QUOTE_FIELDS = ['class', 'participants', 'discount_code', 'display_currency', 'shown_total'] as const;
export const APPLY_FIELDS = ['class', 'participants', 'code'] as const;
const CODE_PATTERN = /^[A-Z0-9_-]{1,32}$/;
const SHOWN_TOTAL = /^\d{1,6}\.\d{2}$/;
const CODE_INPUT_CAP = 64;
export const NO_CODE = Symbol('no code');

export interface QuoteInput {
  classSlug: string;
  participants: number;
  code: unknown;
  displayCurrency: DisplayCurrency | null;
  shownCents: bigint | null;
}

const invalid = (errors: FieldError[]) => new ApiError('E_VALIDATION', 400, 'Some details need fixing.', errors);

/** Step 6. Unknown fields are refused first, then every field is checked and all problems are listed. */
export function parseQuoteRequest(value: unknown, allowed: readonly string[]): QuoteInput {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) throw new ApiError('E_MALFORMED_JSON', 400);
  const body = value as Record<string, unknown>;
  const unknown = Object.keys(body).filter((name) => !allowed.includes(name)).sort();
  if (unknown.length > 0) throw invalid(unknown.map((name) => ({ field: SAFE_NAME.test(name) ? name : '_unknown', code: 'unknown_field', message: 'This field is not accepted.' })));
  const errors: FieldError[] = [];
  const add = (field: string, code: string, message: string) => errors.push({ field, code, message });
  const input: QuoteInput = { classSlug: '', participants: 1, code: NO_CODE, displayCurrency: null, shownCents: null };

  if (!('class' in body)) add('class', 'required', 'This is required.');
  else if (typeof body['class'] !== 'string' || !isSlug(body['class'])) add('class', 'invalid_slug', 'Use a class slug such as wheel-throwing-basics.');
  else input.classSlug = body['class'];

  const people = body['participants'];
  if (!('participants' in body)) add('participants', 'required', 'This is required.');
  else if (typeof people !== 'number' || !Number.isInteger(people)) add('participants', 'not_an_integer', 'Use a whole number.');
  else if (people < 1 || people > 4) add('participants', 'out_of_range', 'Choose 1 to 4 people.');
  else input.participants = people;

  if (allowed.includes('code')) {
    if (!('code' in body)) add('code', 'required', 'This is required.');
    else input.code = body['code'];
  } else if (body['discount_code'] !== undefined && body['discount_code'] !== null) {
    input.code = body['discount_code'];
  }
  if (allowed.includes('display_currency') && body['display_currency'] !== undefined && body['display_currency'] !== null) {
    if (isCurrency(body['display_currency'])) input.displayCurrency = body['display_currency'];
    else add('display_currency', 'invalid_choice', 'Choose SGD, USD, EUR, GBP or JPY.');
  }
  if (allowed.includes('shown_total') && body['shown_total'] !== undefined && body['shown_total'] !== null) {
    const shown = body['shown_total'];
    if (typeof shown === 'string' && SHOWN_TOTAL.test(shown)) input.shownCents = parseUnits(shown, 2);
    else add('shown_total', 'invalid_amount', 'Use an amount like 170.00.');
  }
  if (errors.length > 0) throw invalid(errors);
  return input;
}

/** The code text of SPEC.md 5.5: trimmed, upper-cased, pattern and length. Null when it can not be a code. */
export function normaliseCode(raw: unknown): string | null {
  if (typeof raw !== 'string' || raw.length > CODE_INPUT_CAP || !/^[\x00-\x7f]*$/.test(raw)) return null;
  const text = raw.trim().toUpperCase();
  return CODE_PATTERN.test(text) ? text : null;
}
