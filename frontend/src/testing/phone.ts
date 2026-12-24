import { readSrc } from './files';

// Helpers of the Part 9c phone tests (K-9c.2.1). jsdom has no layout, so these read the style sheets: nothing here measures a browser.

/** The bodies of every rule whose selector list holds this selector (also inside one @media level), joined. */
export function rules(css: string, selector: string): string {
  const pattern = new RegExp(`(^|,)\\s*${selector.replace(/[.[\]()*+?^$|\\>:"=]/g, '\\$&')}\\s*(,|$)`);
  return [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter((m) => pattern.test(m[1])).map((m) => m[2]).join('\n');
}

export interface MediaBlock {
  condition: string;
  body: string;
}

/** Every @media block (nested ones too), with its condition and its text. */
export function mediaList(css: string): MediaBlock[] {
  const found: MediaBlock[] = [];
  const m = /@media([^{]*)\{/g;
  let hit: RegExpExecArray | null;
  while ((hit = m.exec(css))) {
    let depth = 1;
    let i = m.lastIndex;
    while (i < css.length && depth > 0) depth += css[i] === '{' ? 1 : css[i] === '}' ? -1 : 0, i++;
    found.push({ condition: hit[1].trim(), body: css.slice(m.lastIndex, i - 1) });
  }
  return found;
}

const tokens = (): string => readSrc('styles/tokens.css');

/** A length in rem or px as pixels (1rem = 16px); a var() is looked up in tokens.css; NaN when it is neither. */
export function px(value: string): number {
  const v = value.trim();
  const ref = /^var\((--[a-z0-9-]+)\)$/.exec(v);
  if (ref) {
    const def = new RegExp(`${ref[1]}:\\s*([^;]+);`).exec(tokens());
    return def ? px(def[1]) : NaN;
  }
  const rem = /^(-?[\d.]+)rem$/.exec(v);
  if (rem) return Number(rem[1]) * 16;
  const pixels = /^(-?[\d.]+)px$/.exec(v);
  return pixels ? Number(pixels[1]) : NaN;
}

/** The value of one declaration in a rule body, or null. */
export function decl(body: string, property: string): string | null {
  const m = new RegExp(`(?:^|[;\\s])${property}:\\s*([^;]+)`).exec(body);
  return m ? m[1].trim() : null;
}
