// NF-DM-04: WCAG 2.2 contrast of every token pair in both themes (S-13: 1.4.3 and 1.4.11).
// Usage: check-contrast.mjs [file]   default UIUX.md; reads the token table of UIUX.md section 2.1
// or the custom properties of frontend/src/styles/tokens.css (copied from UIUX.md in batch 1.3).
import { readFileSync } from 'node:fs';
import { isMain, report } from './lib.mjs';

export const TEXT_TOKENS = ['--c-text', '--c-text-muted', '--c-link', '--c-success', '--c-error', '--c-warning', '--c-info', '--c-teal'];
export const PART_TOKENS = ['--c-border', '--c-focus', '--c-accent'];
export const SURFACES = ['--c-bg', '--c-surface', '--c-surface-2'];
export const TEXT_MIN = 4.5;
export const PART_MIN = 3;

// Part 9b (D-97, NF-VIS-01). The two bands and the six class tints carry text, links, the teal and the interface parts of cards and buttons.
export const BANDS = ['--c-band-sage', '--c-band-butter'];
const CLASS_NAMES = ['wheel', 'bowl', 'glaze', 'kids', 'mug', 'vase'];
export const TINTS = CLASS_NAMES.map((n) => `--c-tint-${n}`);
/** The glaze of a drawing against its tint: a graphic, 3 to 1. */
export const DEEPS = CLASS_NAMES.map((n) => [`--c-deep-${n}`, `--c-tint-${n}`]);
export const BAND_TEXT = ['--c-text', '--c-text-muted', '--c-link', '--c-teal'];
export const BAND_PARTS = ['--c-border', '--c-focus', '--c-accent', '--c-teal'];
/** The clay band (hero and footer): text, secondary text, the outline of the secondary button and the focus ring; the art colours are graphics. */
export const CLAY = '--c-band-clay';
export const CLAY_TEXT = ['--c-on-clay', '--c-on-clay-muted'];
export const CLAY_PARTS = ['--c-on-clay', '--c-focus-on-clay'];
export const ART = ['--c-art-1', '--c-art-2', '--c-art-3', '--c-art-4'];

/**
 * The pairs of the calendar of step 1 (Part 10, NF-CAL-02, D-117): [foreground, background, minimum]. Every one uses existing tokens; naming them here keeps
 * a change of a token from breaking the calendar unseen. Day number on the card; a day before the cutoff, lighter, on both stripes of its hatch; the number of
 * the chosen day on the accent fill (the dot of that day is the same pair); the dot of a day with sessions; the ring of the cutoff day; the focus ring on the
 * card and over a hatched day.
 */
export const CALENDAR_PAIRS = [
  ['--c-text', '--c-surface', TEXT_MIN],
  ['--c-text-muted', '--c-surface', TEXT_MIN],
  ['--c-text-muted', '--c-surface-2', TEXT_MIN],
  ['--c-on-accent', '--c-accent', TEXT_MIN],
  ['--c-accent', '--c-surface', PART_MIN],
  ['--c-teal', '--c-surface', PART_MIN],
  ['--c-focus', '--c-surface', PART_MIN],
  ['--c-focus', '--c-surface-2', PART_MIN],
];

function channel(v) {
  const c = v / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

export function luminance(hex) {
  const m = /^#([0-9a-f]{6})$/i.exec(hex);
  if (!m) throw new Error(`not a #rrggbb colour: ${hex}`);
  const n = parseInt(m[1], 16);
  return 0.2126 * channel((n >> 16) & 255) + 0.7152 * channel((n >> 8) & 255) + 0.0722 * channel(n & 255);
}

export function ratio(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

// UIUX.md rows: | `--c-bg` | role | #FBF7F2 | #1A1411 |
export function parseMarkdownTokens(text) {
  const themes = { light: {}, dark: {} };
  for (const line of text.split('\n')) {
    const m = /^\|\s*`(--c-[a-z0-9-]+)`\s*\|[^|]*\|\s*(#[0-9A-Fa-f]{6})\s*\|\s*(#[0-9A-Fa-f]{6})\s*\|/.exec(line);
    if (m) { themes.light[m[1]] = m[2]; themes.dark[m[1]] = m[3]; }
  }
  return themes;
}

// tokens.css: :root / [data-theme="light"] blocks are light, [data-theme="dark"] blocks are dark.
export function parseCssTokens(text) {
  const themes = { light: {}, dark: {} };
  for (const b of text.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const sel = b[1];
    const target = /data-theme\s*=\s*["']dark["']/.test(sel) ? themes.dark : /:root|data-theme\s*=\s*["']light["']/.test(sel) ? themes.light : null;
    // The "System" block (:root:not([data-theme]) inside @media) repeats the dark values; it must not replace the light ones.
    if (!target || /@media|:not\(/.test(sel)) continue;
    for (const d of b[2].matchAll(/(--c-[a-z0-9-]+)\s*:\s*(#[0-9A-Fa-f]{6})\s*;/g)) target[d[1]] = d[2];
  }
  return themes;
}

export function checkContrast(themes) {
  const problems = [];
  const lines = [];
  let pairs = 0;
  for (const [theme, t] of Object.entries(themes)) {
    const need = (name) => { if (!t[name]) problems.push(`theme ${theme} token ${name} is missing`); return Boolean(t[name]); };
    const check = (fg, bg, min, tag = '') => {
      if (!need(fg) || !need(bg)) return;
      pairs++;
      const r = ratio(t[fg], t[bg]);
      lines.push(`${theme} ${tag}${fg} on ${bg} ${r.toFixed(2)} (min ${min})`);
      if (r < min) problems.push(`theme ${theme} ${tag}${fg} on ${bg} ratio ${r.toFixed(2)} below ${min}`);
    };
    for (const s of SURFACES) {
      for (const fg of TEXT_TOKENS) check(fg, s, TEXT_MIN);
      for (const fg of PART_TOKENS) check(fg, s, PART_MIN);
    }
    check('--c-on-accent', '--c-accent', TEXT_MIN);
    check('--c-on-teal', '--c-teal', TEXT_MIN);
    // The bands and the tints are surfaces too, but text on them is checked per pair, not "every text token", so the list stays what is used.
    for (const surface of [...BANDS, ...TINTS]) {
      for (const fg of BAND_TEXT) check(fg, surface, TEXT_MIN);
      for (const fg of BAND_PARTS) check(fg, surface, PART_MIN);
    }
    for (const fg of CLAY_TEXT) check(fg, CLAY, TEXT_MIN);
    for (const fg of CLAY_PARTS) check(fg, CLAY, PART_MIN);
    for (const [deep, tint] of DEEPS) check(deep, tint, PART_MIN);
    for (const art of ART) check(art, CLAY, PART_MIN);
    for (const [fg, bg, min] of CALENDAR_PAIRS) check(fg, bg, min, 'calendar: ');
  }
  return { problems, pairs, lines };
}

if (isMain(import.meta.url)) {
  const file = process.argv[2] ?? 'UIUX.md';
  const text = readFileSync(file, 'utf8');
  const themes = file.endsWith('.css') ? parseCssTokens(text) : parseMarkdownTokens(text);
  const { problems, pairs, lines } = checkContrast(themes);
  if (problems.length === 0) {
    for (const l of lines) console.log(l);
    console.log(`check-contrast: ${pairs} pairs checked`);
  }
  process.exitCode = report('check-contrast', problems);
}
