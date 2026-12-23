import { Booking } from '../../core/api/generated';

// The calendar file of the confirmation (F-BOOK-10), made in the browser from the frozen booking. Output rules of NF-SEC-11: RFC 5545
// text escaping, lines folded at 75 octets, line breaks removed from visitor text, a download named after the reference code only.
const REFERENCE = /^KC-[ABCDEFGHJKMNPQRSTVWXYZ23456789]{8}$/;
const INSTANT = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})Z$/;
const LINE_BREAKS = /[\p{Cc}\u2028\u2029]+/gu;
const MEDIA_TYPE = 'text/calendar;charset=utf-8';
const LOCATION = 'Kiln and Clay Studio (fictional), Singapore';
const encoder = new TextEncoder();

/** One TEXT value: line breaks and other control characters become one space (never kept), then \ ; and , get a backslash. */
const text = (value: string): string => value.replace(LINE_BREAKS, ' ').replace(/[\\;,]/g, '\\$&');

/** "20270105T020000Z" from "2027-01-05T02:00:00Z". */
function stamp(instant: string): string {
  const m = INSTANT.exec(instant);
  if (!m) throw new Error('not an instant');
  return `${m[1]}${m[2]}${m[3]}T${m[4]}${m[5]}${m[6]}Z`;
}

/** Folds one content line: at most 75 octets a line, each continuation line starts with one space, no character is cut in two. */
function fold(line: string): string {
  const lines: string[] = [];
  let current = '';
  let size = 0;
  for (const char of line) {
    const width = encoder.encode(char).length;
    if (size + width > 75) {
      lines.push(current);
      current = ' ';
      size = 1;
    }
    current += char;
    size += width;
  }
  lines.push(current);
  return lines.join('\r\n');
}

/** The file name of the download: the reference code and ".ics". A reference of any other shape gives a fixed name. */
export const icsFileName = (booking: Booking): string => `${REFERENCE.test(booking.reference) ? booking.reference : 'booking'}.ics`;

/** One event with exactly these properties; visitor text appears only as escaped text inside DESCRIPTION. */
export function buildIcs(booking: Booking): string {
  const people = booking.participants === 1 ? '1 person' : `${booking.participants} people`;
  const description = [`Booked by ${text(booking.name)}.`, `Reference: ${text(booking.reference)}.`, `People: ${people}.`, 'No payment was taken. Demo studio.'].join('\\n');
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Kiln and Clay Studio//Booking demo//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${text(booking.reference)}@kiln-and-clay.invalid`,
    `DTSTAMP:${stamp(booking.created_at)}`,
    `DTSTART:${stamp(booking.session.starts_at)}`,
    `SUMMARY:${text(booking.price_snapshot.class_title)}`,
    `DESCRIPTION:${description}`,
    `LOCATION:${text(LOCATION)}`,
    'STATUS:CONFIRMED',
    'END:VEVENT',
    'END:VCALENDAR',
  ];
  return lines.map(fold).join('\r\n') + '\r\n';
}

/** Starts the download of the calendar file through a temporary link to a Blob. */
export function downloadIcs(booking: Booking, doc: Document): void {
  const url = URL.createObjectURL(new Blob([buildIcs(booking)], { type: MEDIA_TYPE }));
  const link = doc.createElement('a');
  link.href = url;
  link.download = icsFileName(booking);
  doc.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}
