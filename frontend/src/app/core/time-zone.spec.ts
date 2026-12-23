import { TestBed } from '@angular/core/testing';
import { readSrc } from '../../testing/files';
import { BROWSER_ZONE, STUDIO_ZONE, formatSession, formatStudioDay, formatStudioTime, formatVisitorTime, studioDayKey } from './format';

// NF-TIME-01 (features/resilience.feature): CI runs the frontend tests once with TZ Asia/Singapore and once with
// TZ America/New_York. The time display must give the same studio text in both runs and the visitor time of the run's zone.
const machineZone = () => new Intl.DateTimeFormat().resolvedOptions().timeZone;
const ciWorkflow = () => readSrc('../../.github/workflows/ci.yml');
/** 2027-01-05T02:00:00Z is 10:00 on Tuesday 5 January in the studio and 21:00 on Monday 4 January in New York. */
const INSTANT = '2027-01-05T02:00:00Z';
const LATE = '2027-01-05T17:00:00Z';

describe('NF-TIME-01 time display under a fixed and a different time zone', () => {
  it('T-TIME-005: CI runs the frontend tests with the fixed zone Asia/Singapore', () => {
    expect(ciWorkflow()).toMatch(/TZ=Asia\/Singapore npm test/);
  });

  it('T-TIME-005: a run that names a zone really runs in it', () => {
    const asked = process.env['TZ'];
    if (asked) expect(machineZone()).toBe(asked);
    expect(machineZone()).toBeTruthy();
  });

  it('T-TIME-005: the studio text is the same in any machine zone', () => {
    expect(formatSession(INSTANT)).toBe('Tue 5 Jan, 10:00');
    expect(formatStudioTime(INSTANT)).toBe('10:00');
    expect(formatStudioDay(LATE)).toBe('Wednesday, 6 January 2027');
    expect(studioDayKey(LATE)).toBe('2027-01-06');
  });

  it('T-TIME-006: CI also runs the frontend tests with a different zone, America/New_York', () => {
    expect(ciWorkflow()).toMatch(/TZ=America\/New_York npm test/);
  });

  it('T-TIME-006: the visitor zone is the machine zone and the visitor time is shown in it', () => {
    TestBed.configureTestingModule({});
    const zone = TestBed.inject(BROWSER_ZONE);
    expect(zone).toBe(machineZone());
    const expected = new Intl.DateTimeFormat('en-GB', { timeZone: zone, weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(INSTANT));
    expect(formatVisitorTime(INSTANT, zone)).toBe(expected);
    if (zone === 'America/New_York') expect(formatVisitorTime(INSTANT, zone)).toBe('Mon 4 Jan, 21:00');
    if (zone === STUDIO_ZONE) expect(formatVisitorTime(INSTANT, zone)).toBe(formatSession(INSTANT));
  });
});
