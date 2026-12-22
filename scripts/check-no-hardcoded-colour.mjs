// NF-DM-03 (D-05): no colour value outside frontend/src/styles/tokens.css.
// Usage: check-no-hardcoded-colour.mjs [dir]   default frontend/src
// Scans .css, .html, .svg and non-spec .ts files. Pattern based: it reads colour properties and style
// attributes only and cannot follow data flow. System colours (ButtonText, Highlight ...), currentColor,
// transparent, inherit and var(...) are allowed.
import { readFileSync } from 'node:fs';
import { basename } from 'node:path';
import { isMain, report, walk } from './lib.mjs';

const NAMED = ('aliceblue antiquewhite aqua aquamarine azure beige bisque black blanchedalmond blue blueviolet brown burlywood cadetblue chartreuse chocolate coral cornflowerblue cornsilk crimson cyan darkblue darkcyan darkgoldenrod darkgray darkgreen darkgrey darkkhaki darkmagenta darkolivegreen darkorange darkorchid darkred darksalmon darkseagreen darkslateblue darkslategray darkslategrey darkturquoise darkviolet deeppink deepskyblue dimgray dimgrey dodgerblue firebrick floralwhite forestgreen fuchsia gainsboro ghostwhite gold goldenrod gray green greenyellow grey honeydew hotpink indianred indigo ivory khaki lavender lavenderblush lawngreen lemonchiffon lightblue lightcoral lightcyan lightgoldenrodyellow lightgray lightgreen lightgrey lightpink lightsalmon lightseagreen lightskyblue lightslategray lightslategrey lightsteelblue lightyellow lime limegreen linen magenta maroon mediumaquamarine mediumblue mediumorchid mediumpurple mediumseagreen mediumslateblue mediumspringgreen mediumturquoise mediumvioletred midnightblue mintcream mistyrose moccasin navajowhite navy oldlace olive olivedrab orange orangered orchid palegoldenrod palegreen paleturquoise palevioletred papayawhip peachpuff peru pink plum powderblue purple rebeccapurple red rosybrown royalblue saddlebrown salmon sandybrown seagreen seashell sienna silver skyblue slateblue slategray slategrey snow springgreen steelblue tan teal thistle tomato turquoise violet wheat white whitesmoke yellow yellowgreen').split(' ');
const NAMED_RE = new RegExp(`(?<![\\w-])(?:${NAMED.join('|')})(?![\\w-])`, 'i');
const FUNC_RE = /\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color|color-mix)\s*\(/i;
const HEX_RE = /#[0-9a-f]{3,8}\b/i;
const COLOUR_PROP = /^(?:color|background|background-color|background-image|border(?:-[a-z]+)*|outline(?:-color)?|fill|stroke|box-shadow|text-shadow|text-decoration(?:-color)?|caret-color|accent-color|column-rule(?:-color)?)$/i;

export function badValue(value) {
  const v = value.replace(/var\([^)]*\)/gi, '');
  return HEX_RE.test(v) || FUNC_RE.test(v) || NAMED_RE.test(v);
}

// Declarations of a CSS text or of a style attribute: "prop: value; prop: value".
export function cssProblems(text) {
  const out = [];
  for (const d of text.matchAll(/([a-z-]+)\s*:\s*([^;{}]+)/gi)) {
    if (COLOUR_PROP.test(d[1]) && badValue(d[2])) out.push(`${d[1]}: ${d[2].trim()}`);
  }
  return out;
}

export function svgProblems(text) {
  const out = [];
  for (const a of text.matchAll(/\b(fill|stroke|stop-color|flood-color|color)\s*=\s*"([^"]*)"/gi)) {
    if (badValue(a[2])) out.push(`${a[1]}="${a[2]}"`);
  }
  return out;
}

export function checkFile(name, text) {
  const out = [];
  if (name.endsWith('.css')) {
    if (basename(name) === 'tokens.css') return out;
    out.push(...cssProblems(text.replace(/\/\*[\s\S]*?\*\//g, '')));
  } else if (name.endsWith('.html') || name.endsWith('.ts') || name.endsWith('.svg')) {
    if (/\.spec\.ts$/.test(name)) return out;
    for (const m of text.matchAll(/\bstyle\s*=\s*(["'])(.*?)\1/gs)) out.push(...cssProblems(m[2]));
    for (const m of text.matchAll(/\bstyles\s*:\s*(?:\[\s*)?([`'"])([\s\S]*?)\1/g)) out.push(...cssProblems(m[2]));
    for (const m of text.matchAll(/\[style\.(?:color|background(?:-color)?|border-color|outline-color|fill|stroke)\]\s*=\s*"([^"]*)"/g)) if (badValue(m[1])) out.push(`[style]: ${m[1]}`);
    out.push(...svgProblems(text));
  }
  return out;
}

export function checkDir(dir) {
  const problems = [];
  for (const file of walk(dir)) {
    if (!/\.(css|html|svg|ts)$/.test(file)) continue;
    for (const p of checkFile(file, readFileSync(file, 'utf8'))) problems.push(`${file}: hardcoded colour ${p}`);
  }
  return problems;
}

if (isMain(import.meta.url)) process.exitCode = report('check-no-hardcoded-colour', checkDir(process.argv[2] ?? 'frontend/src'));
