/** Display helpers for class facts. Visitor-independent text only; everything is plain text for interpolation. */
export const STUDIO_ZONE = 'Asia/Singapore';

const SESSION_TIME = new Intl.DateTimeFormat('en-GB', {
  timeZone: STUDIO_ZONE,
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

/** "Tue 5 Jan, 10:00" in the studio zone (SPEC.md 5.7), for an instant such as 2027-01-05T02:00:00Z. */
export function formatSession(instant: string): string {
  return SESSION_TIME.format(new Date(instant));
}

export const capitalise = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);

export const priceText = (currency: string, amount: string): string => `${currency} ${amount}`;
