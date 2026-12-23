import { ApiError, FieldError } from './api-error';
import { SAFE_NAME } from './class-query';
import { DisplayCurrency, isCurrency, parseUnits } from './demo-pricing';
import { NO_CODE } from './quote-request';

// The request rules of SPEC.md 5.5 for POST /api/v1/bookings/, the same as backend/booking/bookings.py. DemoBookingApi refuses what
// Django refuses. Step 6 of SPEC.md 5.3: unknown fields first, then the header and every field, all problems listed.
export const BOOKING_FIELDS = ['session', 'participants', 'name', 'email', 'discount_code', 'shown_total', 'display_currency'] as const;
const KEY_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const SHOWN_TOTAL = /^\d{1,6}\.\d{2}$/;
// Control characters (category Cc), then the bidirectional and zero-width characters of backend/booking/validation.py.
const CONTROL = /\p{Cc}/u;
const FORBIDDEN_FORMAT = /[\u202a-\u202e\u2066-\u2069\u200b-\u200d\u2060\ufeff]/;
const MAX_ROW_ID = 2 ** 53 - 1;

export interface BookingInput {
  key: string;
  session: number;
  participants: number;
  name: string;
  email: string;
  code: unknown;
  shownCents: bigint | null;
  displayCurrency: DisplayCurrency | null;
  /** The request as text, the same for the same booking whatever the order of the fields: the idempotency comparison (F-BOOK-02). */
  fingerprint: string;
}

const invalid = (errors: FieldError[]) => new ApiError('E_VALIDATION', 400, 'Some details need fixing.', errors);

export type Cleaned = { text: string } | { code: string };

/** A general text field: a string without control, hidden direction or zero-width characters, NFC, trimmed, within the caps. */
export function cleanText(value: unknown, min: number, max: number): Cleaned {
  if (typeof value !== 'string') return { code: 'not_a_string' };
  if (CONTROL.test(value)) return { code: 'control_character' };
  if (FORBIDDEN_FORMAT.test(value)) return { code: 'forbidden_character' };
  const text = value.normalize('NFC').trim();
  if (text.length < min) return { code: 'too_short' };
  return [...text].length > max ? { code: 'too_long' } : { text };
}

const TEXT_MESSAGES: Record<string, string> = {
  not_a_string: 'This must be text.',
  control_character: 'This must not contain control characters.',
  forbidden_character: 'This must not contain hidden direction or zero-width characters.',
  too_short: 'This is too short.',
  too_long: 'This is too long.',
};

/** One @, a local part, a domain with a dot, no spaces (SPEC.md 5.5). */
export function isEmail(text: string): boolean {
  const at = text.indexOf('@');
  const domain = text.slice(at + 1);
  return at > 0 && !domain.includes('@') && domain.includes('.') && domain.replace(/^\.+|\.+$/g, '') !== '' && !/\s/.test(text);
}

export function parseBookingRequest(value: unknown, key: string): BookingInput {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) throw new ApiError('E_MALFORMED_JSON', 400);
  const body = value as Record<string, unknown>;
  const unknown = Object.keys(body).filter((name) => !(BOOKING_FIELDS as readonly string[]).includes(name)).sort();
  if (unknown.length > 0) throw invalid(unknown.map((name) => ({ field: SAFE_NAME.test(name) ? name : '_unknown', code: 'unknown_field', message: 'This field is not accepted.' })));
  const errors: FieldError[] = [];
  const add = (field: string, code: string, message: string) => errors.push({ field, code, message });
  const input: BookingInput = { key: '', session: 1, participants: 1, name: '', email: '', code: NO_CODE, shownCents: null, displayCurrency: null, fingerprint: '' };

  if (key === '') add('Idempotency-Key', 'required', 'Send an Idempotency-Key header.');
  else if (!KEY_PATTERN.test(key)) add('Idempotency-Key', 'invalid_key', 'Send an Idempotency-Key header with a UUID version 4 in lower case.');
  else input.key = key;

  const session = body['session'];
  if (!('session' in body)) add('session', 'required', 'This is required.');
  else if (typeof session !== 'number' || !Number.isInteger(session) || session < 1) add('session', 'invalid_session', 'Choose a session.');
  else input.session = session > MAX_ROW_ID ? MAX_ROW_ID : session;

  const people = body['participants'];
  if (!('participants' in body)) add('participants', 'required', 'This is required.');
  else if (typeof people !== 'number' || !Number.isInteger(people)) add('participants', 'not_an_integer', 'Use a whole number.');
  else if (people < 1 || people > 4) add('participants', 'out_of_range', 'Choose 1 to 4 people.');
  else input.participants = people;

  const text = (field: 'name' | 'email', max: number): void => {
    if (!(field in body)) {
      add(field, 'required', 'This is required.');
      return;
    }
    const clean = cleanText(body[field], 1, max);
    if ('code' in clean) add(field, clean.code, TEXT_MESSAGES[clean.code]);
    else if (field === 'email' && !isEmail(clean.text)) add(field, 'invalid_email', 'Enter an e-mail like name@example.com.');
    else input[field] = clean.text;
  };
  text('name', 80);
  text('email', 254);

  if (body['discount_code'] !== undefined && body['discount_code'] !== null) input.code = body['discount_code'];
  if (body['shown_total'] !== undefined && body['shown_total'] !== null) {
    const shown = body['shown_total'];
    if (typeof shown === 'string' && SHOWN_TOTAL.test(shown)) input.shownCents = parseUnits(shown, 2);
    else add('shown_total', 'invalid_amount', 'Use an amount like 170.00.');
  }
  if (body['display_currency'] !== undefined && body['display_currency'] !== null) {
    if (isCurrency(body['display_currency'])) input.displayCurrency = body['display_currency'];
    else add('display_currency', 'invalid_choice', 'Choose SGD, USD, EUR, GBP or JPY.');
  }
  if (errors.length > 0) throw invalid(errors);

  input.fingerprint = JSON.stringify({
    discount_code: input.code === NO_CODE ? null : input.code,
    display_currency: input.displayCurrency,
    email: input.email,
    name: input.name,
    participants: input.participants,
    session: input.session,
    shown_total: input.shownCents === null ? null : String(input.shownCents),
  });
  return input;
}

/**
 * Step 3 of SPEC.md 5.3 for GET and PATCH of a booking: the X-Booking-Email header is present and follows the e-mail rule of SPEC.md 5.5,
 * the same as backend/booking/bookings.py clean_proof_email. A failure names the header, never the value.
 */
export function parseProofEmail(value: unknown): string {
  const clean = cleanText(value, 1, 254);
  if ('code' in clean || !isEmail(clean.text)) {
    throw invalid([{ field: 'X-Booking-Email', code: typeof value === 'string' && value !== '' ? 'invalid_email' : 'required', message: 'Enter an e-mail like name@example.com.' }]);
  }
  return clean.text;
}
