import { InjectionToken } from '@angular/core';

/** Display helpers for class facts and sessions. Every date, time and money text comes from Intl (NF-FE-07). */
export const STUDIO_ZONE = 'Asia/Singapore';

/** The visitor's time zone as the browser reports it. Tests provide another value. */
export const BROWSER_ZONE = new InjectionToken<string>('BROWSER_ZONE', {
  providedIn: 'root',
  factory: () => new Intl.DateTimeFormat().resolvedOptions().timeZone,
});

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

const STUDIO_TIME = new Intl.DateTimeFormat('en-GB', { timeZone: STUDIO_ZONE, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
const STUDIO_DAY = new Intl.DateTimeFormat('en-GB', { timeZone: STUDIO_ZONE, weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const STUDIO_DAY_KEY = new Intl.DateTimeFormat('en-CA', { timeZone: STUDIO_ZONE, year: 'numeric', month: '2-digit', day: '2-digit' });
const visitorFormats = new Map<string, Intl.DateTimeFormat>();

/** "10:00" in the studio zone. */
export const formatStudioTime = (instant: string): string => STUDIO_TIME.format(new Date(instant));

/** "Wednesday 6 January 2027": the studio-zone day of an instant (F-TIME-01). */
export const formatStudioDay = (instant: string): string => STUDIO_DAY.format(new Date(instant));

/** "2027-01-06": the studio-zone day as a key and as a machine-readable date. */
export const studioDayKey = (instant: string): string => STUDIO_DAY_KEY.format(new Date(instant));

/** "Mon 4 Jan, 21:00" in the visitor's zone. */
export function formatVisitorTime(instant: string, zone: string): string {
  let format = visitorFormats.get(zone);
  if (!format) {
    format = new Intl.DateTimeFormat('en-GB', { timeZone: zone, weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
    visitorFormats.set(zone, format);
  }
  return format.format(new Date(instant));
}

/** Money as the en-SG locale writes it ("$85.00" for SGD). `code` writes the currency code instead of the symbol. */
export const formatMoney = (amount: number, currency: string, display: 'symbol' | 'code' = 'symbol'): string =>
  new Intl.NumberFormat('en-SG', { style: 'currency', currency, currencyDisplay: display }).format(amount);

export const capitalise = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);

/** "SGD 85.00": Intl writes the code, followed by a no-break space that is replaced by a plain one. */
export const priceText = (currency: string, amount: string): string => formatMoney(Number(amount), currency, 'code').replace(/\u00a0/g, ' ');

/** Minor units of the display currencies (SPEC.md 5.6). A test checks every entry against Intl.NumberFormat. */
export const MINOR_UNITS: Record<'SGD' | 'USD' | 'EUR' | 'GBP' | 'JPY', number> = { SGD: 2, USD: 2, EUR: 2, GBP: 2, JPY: 0 };

/** An amount without a currency sign and with the minor units of its currency: "85.00", "18,700" for JPY. */
export const formatAmount = (amount: string, currency: keyof typeof MINOR_UNITS): string =>
  new Intl.NumberFormat('en-SG', { minimumFractionDigits: MINOR_UNITS[currency], maximumFractionDigits: MINOR_UNITS[currency] }).format(Number(amount));

const DATE_ONLY = new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', day: 'numeric', month: 'long', year: 'numeric' });

/** "1 January 2027" from a date without a time ("2027-01-01"), as a calendar day, not an instant in a zone. */
export const formatDateOnly = (day: string): string => DATE_ONLY.format(new Date(`${day}T00:00:00Z`));
