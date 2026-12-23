/** A small reader for the calendar files the app makes: unfolds the lines and lists each property (RFC 5545 section 3.1). */
export interface IcsLine {
  name: string;
  params: string;
  value: string;
}

export const unfold = (text: string): string => text.replace(/\r\n[ \t]/g, '');

/** The raw value text with the RFC 5545 escapes undone. */
export const unescapeText = (value: string): string => value.replace(/\\([\\;,nN])/g, (_m, c: string) => (c === 'n' || c === 'N' ? '\n' : c));

export function parseIcs(text: string): IcsLine[] {
  const lines = unfold(text).split('\r\n');
  if (lines.pop() !== '') throw new Error('the file must end with CRLF');
  return lines.map((line) => {
    const m = /^([A-Z][A-Z-]*)((?:;[^:]*)?):(.*)$/.exec(line);
    if (!m) throw new Error(`not a property line: ${JSON.stringify(line)}`);
    return { name: m[1], params: m[2], value: m[3] };
  });
}
