import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';

// Tests run with the frontend folder as the working directory (the contract test reads ../contracts the same way).
export const src = (...parts: string[]): string => resolve(process.cwd(), 'src', ...parts);
export const readSrc = (...parts: string[]): string => readFileSync(src(...parts), 'utf8');
export const exists = (...parts: string[]): boolean => existsSync(src(...parts));

/** Every file under src/, relative to src. */
export function listSrc(dir = ''): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(src(dir))) {
    const rel = dir ? join(dir, entry) : entry;
    if (statSync(src(rel)).isDirectory()) out.push(...listSrc(rel));
    else out.push(rel);
  }
  return out;
}

/** The global stylesheet with its local imports followed, comments removed. */
export function allCss(): string {
  return listSrc('styles')
    .filter((f) => f.endsWith('.css'))
    .map((f) => readSrc(f))
    .concat(readSrc('styles.css'))
    .join('\n')
    .replace(/\/\*[\s\S]*?\*\//g, '');
}

/** Body of the first rule whose selector matches, or '' (flat rules and rules inside one @media level). */
export function ruleBody(css: string, selector: RegExp): string {
  for (const m of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) if (selector.test(m[1])) return m[2];
  return '';
}

/** Text of the @media block whose condition matches, or ''. */
export function mediaBlock(css: string, condition: RegExp): string {
  const m = /@media([^{]*)\{/g;
  let hit: RegExpExecArray | null;
  while ((hit = m.exec(css))) {
    if (!condition.test(hit[1])) continue;
    let depth = 1;
    let i = m.lastIndex;
    while (i < css.length && depth > 0) depth += css[i] === '{' ? 1 : css[i] === '}' ? -1 : 0, i++;
    return css.slice(m.lastIndex, i - 1);
  }
  return '';
}

/** Text of every @media block whose condition matches, joined (a rule set may be split over several files). */
export function mediaBlocks(css: string, condition: RegExp): string {
  const found: string[] = [];
  const m = /@media([^{]*)\{/g;
  let hit: RegExpExecArray | null;
  while ((hit = m.exec(css))) {
    let depth = 1;
    let i = m.lastIndex;
    while (i < css.length && depth > 0) depth += css[i] === '{' ? 1 : css[i] === '}' ? -1 : 0, i++;
    if (condition.test(hit[1])) found.push(css.slice(m.lastIndex, i - 1));
  }
  return found.join('\n');
}
