import { TestBed } from '@angular/core/testing';
import { CUTOFF_DAY, studioDayOf } from './cutoff';

// Part 10 (F-CAL-06 R2): the cutoff of the real build is today in the studio zone, from the browser clock.

describe('F-CAL-06 the real cutoff', () => {
  afterEach(() => {
    vi.useRealTimers();
    TestBed.resetTestingModule();
  });

  it('T-CAL-037: the studio day of an instant is the day in Asia/Singapore: 23:30 UTC is already the next day', () => {
    expect(studioDayOf(new Date('2026-12-24T15:59:59Z'))).toBe('2026-12-24');
    expect(studioDayOf(new Date('2026-12-24T16:00:00Z'))).toBe('2026-12-25');
    expect(studioDayOf(new Date('2026-12-24T23:30:00Z'))).toBe('2026-12-25');
    expect(studioDayOf(new Date('2026-12-31T16:30:00Z'))).toBe('2027-01-01');
  });

  it('T-CAL-037: the token reads the real clock when nothing replaces it', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2027-03-31T23:30:00Z'));
    expect(TestBed.inject(CUTOFF_DAY)).toBe('2027-04-01');
  });
});
