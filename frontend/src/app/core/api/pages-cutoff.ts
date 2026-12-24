import { addDays } from '../calendar';

/**
 * The first day the calendar of the static Pages build allows, and the day its data is built around (F-CAL-06, D-118). ONE fixed date, not the real
 * clock: the Pages data has no server, so the days the visitor sees must not change with the date of the visit and the site must never go stale. It is
 * a Monday, a few days after the writing of Part 10; change it here only, with a decision. The real build never reads it (api.provider.demo.ts is the
 * only file that does), so a real clock still decides the cutoff there.
 */
export const PAGES_CUTOFF_DAY = '2026-12-28';

/** The first day that has a session: three days after the cutoff, so that the visitor sees days that are closed, days without a class, then the classes. */
export const PAGES_FIRST_DAY = addDays(PAGES_CUTOFF_DAY, 3);

/** The clock of the Pages data: the start of the cutoff day in the studio zone (UTC+8, no daylight saving). A session at or before it is closed. */
export const PAGES_CLOCK = Date.parse(`${PAGES_CUTOFF_DAY}T00:00:00+08:00`);
