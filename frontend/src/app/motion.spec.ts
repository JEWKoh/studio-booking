import { allCss, mediaBlock, mediaBlocks, ruleBody } from '../testing/files';

/** Every `name: value;` declaration in the sheet whose property matches, with its value. */
function declarations(css: string, property: RegExp): { name: string; value: string }[] {
  return [...css.matchAll(/([\w-]+)\s*:\s*([^;{}]+);/g)].filter((m) => property.test(m[1])).map((m) => ({ name: m[1], value: m[2].replace(/\s*!important/, '').trim() }));
}

/** The body of every @keyframes block. */
function keyframes(css: string): { name: string; body: string }[] {
  const found: { name: string; body: string }[] = [];
  const open = /@keyframes\s+([\w-]+)\s*\{/g;
  let hit: RegExpExecArray | null;
  while ((hit = open.exec(css))) {
    let depth = 1;
    let i = open.lastIndex;
    while (i < css.length && depth > 0) depth += css[i] === '{' ? 1 : css[i] === '}' ? -1 : 0, i++;
    found.push({ name: hit[1], body: css.slice(open.lastIndex, i - 1) });
  }
  return found;
}

const MOTION = /^(transition|animation)(-[a-z-]+)?$/;
const DURATION = /^(var\(--dur-(fast|base)\)|calc\(var\(--dur-base\) \* \d+\)|0\.01ms)$/;
const LAYOUT = /^(width|height|inline-size|block-size|min-[\w-]+|max-[\w-]+|top|left|right|bottom|inset[\w-]*|margin[\w-]*|padding[\w-]*|border-width|border-[\w]+-width|font-size|line-height|gap|flex[\w-]*|grid[\w-]*)$/;
const ALLOWED_TRANSITIONS = /^(transform|opacity|color|background-color|border-color)(,\s*(transform|opacity|color|background-color|border-color))*$/;

describe('NF-UX-03 one motion rule', () => {
  it('T-UX-036: every transition and animation duration is a duration token and the curve is the --ease token', () => {
    const css = allCss();
    const durations = declarations(css, /^(transition|animation)-duration$/);
    expect(durations.length).toBeGreaterThan(0);
    for (const d of durations) expect(d.value, `${d.name}: ${d.value}`).toMatch(DURATION);
    for (const d of declarations(css, /^(transition|animation)-timing-function$/)) expect(d.value, d.name).toBe('var(--ease)');
    // The shorthands carry a token duration and the token curve, and no time written as a number.
    for (const d of declarations(css, /^(transition|animation)$/)) {
      if (d.value === 'none') continue;
      expect(d.value, `${d.name}: ${d.value}`).toMatch(/var\(--dur-(fast|base)\)|calc\(var\(--dur-base\) \* \d+\)/);
      expect(d.value, `${d.name}: ${d.value}`).toContain('var(--ease)');
      expect(d.value.replace(/var\([^)]*\)|calc\([^)]*\)/g, ''), `${d.name}: ${d.value}`).not.toMatch(/\d+(\.\d+)?m?s\b|ease|linear/);
    }
  });

  it('T-UX-037: no transition: all, only transform, opacity and colour transition, and no layout property is animated', () => {
    const css = allCss();
    expect(css).not.toMatch(/transition(-property)?\s*:\s*[^;]*\ball\b/);
    for (const d of declarations(css, /^transition(-property)?$/)) {
      const properties = d.name === 'transition' ? d.value.split(',').map((part) => part.trim().split(/\s+/)[0]).join(', ') : d.value;
      expect(properties, `${d.name}: ${d.value}`).toMatch(ALLOWED_TRANSITIONS);
    }
    const sheets = keyframes(css);
    expect(sheets.length).toBeGreaterThan(0);
    for (const k of sheets) {
      const props = declarations(k.body, /.*/).map((d) => d.name);
      expect(props.length, k.name).toBeGreaterThan(0);
      for (const p of props) {
        expect(p, `@keyframes ${k.name}`).toMatch(/^(opacity|transform)$/);
        expect(p, `@keyframes ${k.name}`).not.toMatch(LAYOUT);
      }
    }
  });

  it('T-UX-038: reduced motion stops the animations and transitions, and the pulse is declared only for no-preference', () => {
    const css = allCss();
    const reduce = mediaBlock(css, /prefers-reduced-motion:\s*reduce/);
    expect(reduce).toMatch(/animation-duration:\s*0\.01ms\s*!important/);
    expect(reduce).toMatch(/animation-iteration-count:\s*1\s*!important/);
    expect(reduce).toMatch(/transition-duration:\s*0\.01ms\s*!important/);
    const guarded = mediaBlocks(css, /prefers-reduced-motion:\s*no-preference/);
    for (const d of declarations(css, /^animation(-name)?$/)) {
      if (d.value === 'none') continue;
      expect(guarded, `${d.name}: ${d.value}`).toContain(d.value);
    }
    // The skip link is moved by the keyboard, so it appears without a transition.
    expect(ruleBody(css, /\.skip-link\s*$/)).not.toMatch(/transition/);
    expect(ruleBody(css, /\.skip-link:focus\s*$/)).not.toMatch(/transition/);
  });

  it('T-UX-039: card hover is inside a hover media query, press feedback skips keyboard focus, and the pulse lasts at least a second', () => {
    const css = allCss();
    const hover = mediaBlocks(css, /hover:\s*hover/);
    expect(hover).toMatch(/\.class-card:hover/);
    for (const m of css.matchAll(/([^{}]*:hover[^{}]*)\{([^{}]*)\}/g)) {
      if (hover.includes(m[1].trim())) continue;
      expect.unreachable(`:hover rule outside (hover: hover): ${m[1].trim()}`);
    }
    // D-101: a card may lift by translateY (a transform, no layout); nothing may change margin, padding, size or position.
    for (const m of hover.matchAll(/([^{}]*)\{([^{}]*)\}/g)) {
      expect(m[2], `hover rule ${m[1].trim()} changes no layout`).not.toMatch(/margin|padding|width|height|inset|top|left|block-size|inline-size/);
      for (const t of m[2].matchAll(/transform:\s*([^;]+)/g)) expect(t[1].trim(), `hover rule ${m[1].trim()}`).toMatch(/^translateY\(/);
    }
    expect(css).toMatch(/\.btn:active:not\(:focus-visible\)\s*\{[^}]*transform:\s*scale\(/);
    const pulse = declarations(css, /^animation(-duration)?$/).find((d) => /skeleton-pulse|calc\(/.test(d.value))!;
    const factor = Number(/\* (\d+)\)/.exec(pulse.value)?.[1]);
    expect(factor * 200).toBeGreaterThanOrEqual(1000);
    expect(pulse.value).toMatch(/infinite/);
    // The pulse is opacity only; the check of the confirmation has no keyframes at all (D-101), so the rule holds for every keyframe sheet.
    for (const k of keyframes(css)) expect(k.body).not.toContain('transform');
  });
});
