import { cleanText, isEmail } from '../api/booking-request';

// The client side of the name and e-mail rules of SPEC.md 5.5, the same checks as the server and the demo (helpful only: the server decides, NF-SEC-04).
export const NAME_MAX = 80;
export const EMAIL_MAX = 254;

const HIDDEN = 'Remove control, hidden direction and zero-width characters.';

/** Text as the rules store it: Unicode NFC and trimmed. */
export const tidy = (value: string): string => value.normalize('NFC').trim();

/** The message for a name that breaks a rule, or '' when it is fine. */
export function nameError(value: string): string {
  const clean = cleanText(value, 1, NAME_MAX);
  if (!('code' in clean)) return '';
  if (clean.code === 'too_short') return 'Enter your name';
  if (clean.code === 'too_long') return `Use ${NAME_MAX} characters or fewer. Your name has ${[...tidy(value)].length}.`;
  return HIDDEN;
}

/** The message for an e-mail address that breaks a rule, or '' when it is fine. */
export function emailError(value: string): string {
  const clean = cleanText(value, 1, EMAIL_MAX);
  if ('code' in clean) {
    if (clean.code === 'too_short') return 'Enter your e-mail address';
    if (clean.code === 'too_long') return `Use ${EMAIL_MAX} characters or fewer.`;
    return HIDDEN;
  }
  return isEmail(clean.text) ? '' : 'Enter an e-mail like name@example.com.';
}
