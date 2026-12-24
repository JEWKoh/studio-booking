import { readExample } from '../../../testing/contract';
import { corpus } from '../../../testing/booking-flow';
import { parseIcs, unescapeText, unfold } from '../../../testing/ics-parse';
import { Booking } from '../../core/api/generated';
import { buildIcs, icsFileName } from './ics';

// NF-SEC-11 (.ics output rules) and the .ics half of NF-SEC-17: RFC 5545 escaping, folding at 75 octets, a fixed file name.
const base = readExample('bookings.create').response.body as Booking;
const made = (name: string, title = base.session.class_title): Booking => ({ ...base, name, session: { ...base.session, class_title: title }, price_snapshot: { ...base.price_snapshot, class_title: title } });
const EXPECTED = ['BEGIN', 'VERSION', 'PRODID', 'CALSCALE', 'METHOD', 'BEGIN', 'UID', 'DTSTAMP', 'DTSTART', 'SUMMARY', 'DESCRIPTION', 'LOCATION', 'STATUS', 'END', 'END'];
const octets = (line: string) => new TextEncoder().encode(line).length;
const get = (text: string, name: string) => parseIcs(text).find((l) => l.name === name)!;

describe('NF-SEC-11 the .ics file', () => {
  it('T-SEC-034: a comma, a semicolon and a backslash are escaped and a line break never reaches a value', () => {
    const text = buildIcs(made('Ann; Lee, Jr\\ Tan\r\nsecond line\nthird'));
    const description = unfold(text).split('\r\n').find((l) => l.startsWith('DESCRIPTION:'))!;
    expect(description).toContain('Ann\\; Lee\\, Jr\\\\ Tan');
    expect(description).not.toMatch(/[^\\]\\[^\\;,nN]/);
    expect(text.replace(/\r\n/g, '')).not.toMatch(/[\r\n]/);
    expect(text.split('\r\n').every((l) => !l.includes('\n') && !l.includes('\r'))).toBe(true);
    expect(unescapeText(get(text, 'DESCRIPTION').value)).toContain('Ann; Lee, Jr\\ Tan second line third');
  });

  it('T-SEC-034: a title with special characters is escaped in the summary', () => {
    const text = buildIcs(made('Mei Tan', 'Clay, glaze; fire \\ done'));
    expect(unfold(text)).toContain('SUMMARY:Clay\\, glaze\\; fire \\\\ done\r\n');
  });

  it('T-SEC-035: a fake property line in a name stays text inside the description', () => {
    const text = buildIcs(made('x\nATTENDEE:mailto:evil@example.com'));
    const lines = parseIcs(text);
    expect(lines.map((l) => l.name)).not.toContain('ATTENDEE');
    expect(unfold(text)).not.toMatch(/\r\nATTENDEE/);
    expect(lines.map((l) => l.name)).toEqual(EXPECTED);
    expect(unescapeText(get(text, 'DESCRIPTION').value)).toContain('x ATTENDEE:mailto:evil@example.com');
  });

  it('T-SEC-036: no line is longer than 75 octets, and unfolding gives the whole text back', () => {
    const title = `Long ${'陶'.repeat(60)} class, ${'a'.repeat(200)}`;
    const text = buildIcs(made('N'.repeat(80), title));
    for (const line of text.split('\r\n')) expect(octets(line)).toBeLessThanOrEqual(75);
    expect(text.split('\r\n').some((l) => l.startsWith(' '))).toBe(true);
    expect(unescapeText(get(text, 'SUMMARY').value)).toBe(title);
    expect(text.includes('\uFFFD')).toBe(false);
  });

  it('T-SEC-037: the download is named after the reference and nothing else', () => {
    expect(icsFileName({ ...base, reference: 'KC-7QX4M2PD' })).toBe('KC-7QX4M2PD.ics');
    expect(icsFileName(made('../../evil";\r\nname'))).toBe(`${base.reference}.ics`);
    expect(icsFileName({ ...base, reference: '../x"\r\n.html' })).toBe('booking.ics');
  });

  it('T-SEC-038: the file holds exactly the properties of one event', () => {
    const text = buildIcs(base);
    const lines = parseIcs(text);
    expect(lines.map((l) => l.name)).toEqual(EXPECTED);
    expect(lines.filter((l) => l.name === 'BEGIN').map((l) => l.value)).toEqual(['VCALENDAR', 'VEVENT']);
    expect(lines.filter((l) => l.name === 'END').map((l) => l.value)).toEqual(['VEVENT', 'VCALENDAR']);
    expect(get(text, 'VERSION').value).toBe('2.0');
    expect(get(text, 'UID').value).toContain(base.reference);
    expect(get(text, 'DTSTART').value).toBe('20270105T020000Z');
    expect(get(text, 'DTSTAMP').value).toBe('20270104T031500Z');
    expect(unescapeText(get(text, 'SUMMARY').value)).toBe('Wheel throwing basics');
    expect(unescapeText(get(text, 'DESCRIPTION').value)).toContain(base.reference);
    expect(unescapeText(get(text, 'DESCRIPTION').value)).toContain('No payment was taken');
    expect(text.endsWith('END:VCALENDAR\r\n')).toBe(true);
  });
});

describe('F-UX-07 the .ics text', () => {
  it('T-UX-010: the calendar file holds no demo or fictional wording and the payment line is plain', () => {
    const text = unfold(buildIcs(base));
    expect(text).not.toMatch(/demo|fictional|sample|not real/i);
    expect(unescapeText(get(text, 'LOCATION').value)).toBe('Kiln and Clay Studio, Singapore');
    expect(get(text, 'PRODID').value).toBe('-//Kiln and Clay Studio//Booking//EN');
    expect(unescapeText(get(text, 'DESCRIPTION').value)).toContain('No payment was taken.');
  });
});

describe('NF-SEC-17 the corpus in the .ics builder', () => {
  it.each(corpus().map((e) => [e.id, e.value]))('T-SEC-049: corpus %s leaves exactly the expected properties', (_id, value) => {
    for (const text of [buildIcs(made(value)), buildIcs(made('Mei Tan', value))]) {
      expect(parseIcs(text).map((l) => l.name)).toEqual(EXPECTED);
      for (const line of text.split('\r\n')) expect(octets(line)).toBeLessThanOrEqual(75);
      expect(text.replace(/\r\n/g, '')).not.toMatch(/[\r\n\u2028\u2029\u0085]/);
    }
  });
});
