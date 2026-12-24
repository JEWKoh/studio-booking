import { DAYS } from './validation/validators';
import { WEEK_START, addDays, addMonths, dayLong, dayName, dayNumber, monthEnd, monthGrid, monthOf, monthStart, monthTitle, moveFocus, weekdayNames } from './calendar';

// Part 10 (F-CAL-02 to F-CAL-04): the date functions of the calendar. Days are strings 'YYYY-MM-DD' and months 'YYYY-MM'; nothing here
// reads the clock or a time zone, so the results are the same in every zone (the studio day is decided where an instant becomes a day).

const flat = (month: string, weekStart?: number) => monthGrid(month, weekStart).flat();

describe('F-CAL-02 month grid', () => {
  it('T-CAL-001: December 2026 with Monday first has 42 cells and starts on Monday 30 November', () => {
    const rows = monthGrid('2026-12', 1);
    expect(rows.length).toBe(6);
    expect(rows.every((r) => r.length === 7)).toBe(true);
    expect(rows[0][0]).toEqual({ day: '2026-11-30', inMonth: false });
    expect(rows[0][1]).toEqual({ day: '2026-12-01', inMonth: true });
    expect(rows[0][6]).toEqual({ day: '2026-12-06', inMonth: true });
    const inMonth = flat('2026-12', 1).filter((c) => c.inMonth);
    expect(inMonth.length).toBe(31);
    expect(inMonth[0].day).toBe('2026-12-01');
    expect(inMonth[30].day).toBe('2026-12-31');
    expect(rows[5][6].day).toBe('2027-01-10');
  });

  it('T-CAL-002: every month of 2027 has six rows, February 2027 included (it starts on a Monday and needs four)', () => {
    for (let m = 1; m <= 12; m++) {
      const month = `2027-${String(m).padStart(2, '0')}`;
      const rows = monthGrid(month);
      expect(rows.length, month).toBe(6);
      expect(rows.every((r) => r.length === 7), month).toBe(true);
      expect(flat(month).filter((c) => c.inMonth).length, month).toBe(Number(monthEnd(month).slice(8)));
    }
    expect(monthGrid('2027-02')[0][0]).toEqual({ day: '2027-02-01', inMonth: true });
  });

  it('T-CAL-003: the first weekday is a parameter: Sunday first starts on Sunday 29 November 2026', () => {
    const rows = monthGrid('2026-12', 0);
    expect(rows[0][0]).toEqual({ day: '2026-11-29', inMonth: false });
    expect(rows[0][2]).toEqual({ day: '2026-12-01', inMonth: true });
    expect(rows.length).toBe(6);
    expect(monthGrid('2026-12', 6)[0][0].day).toBe('2026-11-28');
  });

  it('T-CAL-004: day arithmetic over month and year edges, and months that are shorter', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2027-03-01', -1)).toBe('2027-02-28');
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
    expect(addMonths('2027-01-31', 1)).toBe('2027-02-28');
    expect(addMonths('2028-01-31', 1)).toBe('2028-02-29');
    expect(addMonths('2026-12-15', 1)).toBe('2027-01-15');
    expect(addMonths('2027-01-15', -1)).toBe('2026-12-15');
    expect(addMonths('2027-03-31', -1)).toBe('2027-02-28');
    expect(monthOf('2026-12-24')).toBe('2026-12');
    expect(monthStart('2026-12')).toBe('2026-12-01');
    expect(monthEnd('2026-12')).toBe('2026-12-31');
    expect(monthEnd('2027-02')).toBe('2027-02-28');
    expect(monthEnd('2028-02')).toBe('2028-02-29');
    expect(dayNumber('2026-12-05')).toBe(5);
  });

  it('T-CAL-007: the week starts on Monday as the day list of the site does, and the headers follow the first weekday', () => {
    expect(DAYS[0]).toBe('mon');
    expect(WEEK_START).toBe(1);
    expect(weekdayNames().map((d) => d.long)).toEqual(['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']);
    expect(weekdayNames().map((d) => d.short)).toEqual(['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']);
    expect(weekdayNames(0).map((d) => d.long)[0]).toBe('Sunday');
    expect(weekdayNames(0).map((d) => d.long)[6]).toBe('Saturday');
    expect(monthTitle('2026-12')).toBe('December 2026');
    expect(monthTitle('2027-01')).toBe('January 2027');
  });
});

describe('F-CAL-03 day names', () => {
  const plain = { sessions: 0, disabled: false, cutoff: false };

  it('T-CAL-006: the name is the full date, then the count, "no classes" or "not available"', () => {
    expect(dayLong('2026-12-26')).toBe('Saturday 26 December 2026');
    expect(dayName('2026-12-26', { ...plain, sessions: 3 })).toBe('Saturday 26 December 2026, 3 sessions');
    expect(dayName('2026-12-26', { ...plain, sessions: 1 })).toBe('Saturday 26 December 2026, 1 session');
    expect(dayName('2026-12-27', plain)).toBe('Sunday 27 December 2026, no classes');
    expect(dayName('2026-12-24', { ...plain, disabled: true })).toBe('Thursday 24 December 2026, not available');
    expect(dayName('2026-12-28', { ...plain, cutoff: true })).toBe('Monday 28 December 2026, no classes, first day you can choose');
    expect(dayName('2026-12-29', { ...plain, sessions: 2, cutoff: true })).toBe('Tuesday 29 December 2026, 2 sessions, first day you can choose');
    expect(dayName('2026-12-24', { sessions: 5, disabled: true, cutoff: false })).toBe('Thursday 24 December 2026, not available');
  });
});

describe('F-CAL-04 key moves', () => {
  it('T-CAL-005: arrows move by a day or a week, Home and End go to the edge of the week, PageUp and PageDown by a month', () => {
    const day = '2026-12-30'; // a Wednesday
    expect(moveFocus(day, 'ArrowRight')).toBe('2026-12-31');
    expect(moveFocus(day, 'ArrowLeft')).toBe('2026-12-29');
    expect(moveFocus(day, 'ArrowDown')).toBe('2027-01-06');
    expect(moveFocus(day, 'ArrowUp')).toBe('2026-12-23');
    expect(moveFocus(day, 'Home')).toBe('2026-12-28'); // Monday
    expect(moveFocus(day, 'End')).toBe('2027-01-03'); // Sunday
    expect(moveFocus(day, 'Home', 0)).toBe('2026-12-27'); // Sunday first
    expect(moveFocus(day, 'End', 0)).toBe('2027-01-02');
    expect(moveFocus('2026-12-28', 'Home')).toBe('2026-12-28');
    expect(moveFocus('2027-01-03', 'End')).toBe('2027-01-03');
    expect(moveFocus(day, 'PageDown')).toBe('2027-01-30');
    expect(moveFocus(day, 'PageUp')).toBe('2026-11-30');
    expect(moveFocus('2027-01-31', 'PageDown')).toBe('2027-02-28');
    expect(moveFocus(day, 'Enter')).toBeNull();
    expect(moveFocus(day, ' ')).toBeNull();
    expect(moveFocus(day, 'a')).toBeNull();
    expect(moveFocus(day, 'Tab')).toBeNull();
  });
});
