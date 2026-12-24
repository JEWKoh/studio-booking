import { InjectionToken } from '@angular/core';
import { studioDayKey } from './format';

/** The studio day (Asia/Singapore) of an instant, as `YYYY-MM-DD`. 23:30 UTC is already the next day there. */
export const studioDayOf = (date: Date): string => studioDayKey(date.toISOString());

/**
 * The first day the calendar of step 1 allows (F-CAL-06, D-118). The real build uses today in the studio zone, because the backend already
 * hides sessions that have started. The static Pages build provides its own fixed day (api.provider.demo.ts), and tests provide the day of
 * their clock.
 */
export const CUTOFF_DAY = new InjectionToken<string>('CUTOFF_DAY', { providedIn: 'root', factory: () => studioDayOf(new Date()) });
