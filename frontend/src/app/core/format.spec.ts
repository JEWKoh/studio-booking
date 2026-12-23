import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { formatMoney, formatStudioDay, formatStudioTime, formatVisitorTime, priceText } from './format';

describe('NF-FE-07 dates and money through Intl', () => {
  it('T-FE-013: money equals the Intl.NumberFormat output', () => {
    expect(formatMoney(85, 'SGD')).toBe(new Intl.NumberFormat('en-SG', { style: 'currency', currency: 'SGD' }).format(85));
    expect(formatMoney(85, 'USD')).toBe(new Intl.NumberFormat('en-SG', { style: 'currency', currency: 'USD' }).format(85));
  });

  it('T-FE-013: priceText keeps the currency code and a plain space', () => {
    expect(priceText('SGD', '85.00')).toBe('SGD 85.00');
    expect(priceText('SGD', '5.50')).toBe('SGD 5.50');
  });

  it('T-FE-013: dates equal the Intl.DateTimeFormat output', () => {
    const instant = '2027-01-05T02:00:00Z';
    expect(formatStudioTime(instant)).toBe('10:00');
    expect(formatStudioDay(instant)).toBe(new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Singapore', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(instant)));
    expect(formatVisitorTime(instant, 'America/New_York')).toBe('Mon 4 Jan, 21:00');
  });

  it('T-FE-014: no source file builds a money or date format by hand', () => {
    const files: string[] = [];
    const walk = (dir: string) => {
      for (const name of readdirSync(dir)) {
        const path = join(dir, name);
        if (statSync(path).isDirectory()) walk(path);
        else if (path.endsWith('.ts') && !path.endsWith('.spec.ts')) files.push(path);
      }
    };
    walk('src/app');
    expect(files.length).toBeGreaterThan(20);
    const hits: string[] = [];
    for (const file of files) {
      const source = readFileSync(file, 'utf8');
      if (/\.toFixed\(|\.padStart\(|\.padEnd\(/.test(source)) hits.push(`${file}: toFixed or pad`);
      if (/\$\{[^}]*\.(getFullYear|getMonth|getDate|getDay|getHours|getMinutes|getSeconds|getUTCFullYear|getUTCMonth|getUTCDate|getUTCHours|getUTCMinutes)\(/.test(source)) hits.push(`${file}: date text built by hand`);
    }
    expect(hits).toEqual([]);
  });
});
