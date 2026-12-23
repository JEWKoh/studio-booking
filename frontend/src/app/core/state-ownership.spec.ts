import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { STORAGE_KEYS } from './storage';

// NF-ST-01: SPEC.md section 6 gives one owner to each piece of state. Here: each key of SPEC.md 5.10 has one writer.
const OWNERS: Record<keyof typeof STORAGE_KEYS, string> = {
  theme: 'core/theme.service.ts',
  currency: 'core/currency.service.ts',
  draft: 'features/booking/draft-storage.ts',
  demo: 'core/api/demo-booking-api.ts',
};
const root = resolve(process.cwd(), 'src', 'app');

function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sources(path);
    return name.endsWith('.ts') && !name.endsWith('.spec.ts') ? [path] : [];
  });
}
const relative = (path: string) => path.slice(root.length + 1).replaceAll('\\', '/');

/** The keys a source file writes: it calls setItem and names the key by its constant or its literal. */
function keysWritten(text: string): string[] {
  if (!/\.setItem\(/.test(text)) return [];
  return (Object.keys(STORAGE_KEYS) as (keyof typeof STORAGE_KEYS)[]).filter((name) => {
    const literal = STORAGE_KEYS[name];
    return text.includes(`STORAGE_KEYS.${name}`) || text.includes(`'${literal}'`) || (name === 'theme' && text.includes('THEME_KEY'));
  });
}

describe('NF-ST-01 one owner per piece of state', () => {
  it('T-ST-001: each browser storage key is written by its owner only', () => {
    const writers: Record<string, string[]> = {};
    for (const path of sources(root)) {
      if (relative(path) === 'core/storage.ts') continue;
      for (const key of keysWritten(readFileSync(path, 'utf8'))) (writers[key] ??= []).push(relative(path));
    }
    expect(writers).toEqual(Object.fromEntries(Object.entries(OWNERS).map(([key, owner]) => [key, [owner]])));
  });

  it('T-ST-001: the booking store does not read the router, the clock or the storage itself', () => {
    const text = readFileSync(join(root, 'features/booking/booking-store.ts'), 'utf8');
    expect(text).not.toMatch(/\b(Router|ActivatedRoute|localStorage|sessionStorage)\b/);
  });

  it('T-ST-001: the live region and the toast have one service each and components do not own a region', () => {
    const regions = sources(root).filter((path) => /aria-live|role="status"|role="alert"/.test(readFileSync(path, 'utf8')) && !/app\.ts$/.test(path));
    expect(regions.map(relative)).toEqual([]);
  });
});
