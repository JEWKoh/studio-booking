// NF-SEC-18: the registry of text sinks and the hostile corpus helper of the Playwright suite (docs/SECURITY.md section 10).
// Plain ES module without dependencies, so its logic is tested in Node (scripts/e2e-sinks.test.mjs) and the browser run in
// GitHub Actions uses the same code. A sink is a place where visitor text goes in (a text field) or comes out (an
// interpolation of a visitor value, the .ics file, the Django admin list). The run refuses to start while a sink of the
// templates is missing from text-sinks.json or has no reach action, so a new sink cannot be skipped.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';

const HERE = import.meta.dirname;

/**
 * Visitor text on output: the name, the e-mail and the search and filter text (in a filter chip). A booking reference and an applied
 * discount code are shown only after the server generated or matched them, so they are not visitor text on output; the fields where
 * a visitor types them are sinks. VISITOR is read on a template expression, VISITOR_SOURCE on the body of a member the template calls.
 */
const VISITOR = /\b(name|email)\b|\bchip\.text\b/;
const VISITOR_SOURCE = /\b(?:url\(\)|u)\.(?:q|max_price|max_duration)\b|\bstore\.(?:name|email)\(\)/;
const NOT_TEXT = new Set(['radio', 'checkbox', 'hidden', 'submit', 'button']);
const TEMPLATE_KINDS = new Set(['field', 'shown']);
/** Longest generated corpus value: the same cap as the component tests (frontend/src/testing/booking-flow.ts). */
const GENERATED_CAP = 2000;

/** Init script for every page: records CSP violations; window.__pwned is the corpus page flag and must stay undefined. */
export const GUARD_SCRIPT =
  "window.__violations = []; document.addEventListener('securitypolicyviolation', (e) => window.__violations.push(e.violatedDirective + ' ' + e.blockedURI));";

const files = (dir) =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? files(path) : [path];
  });

/** The source of the class member `name` (up to the next member), or ''. */
function memberBody(source, name) {
  const at = new RegExp(`\\n  (?:protected |private |public )?(?:readonly )?${name}\\b`).exec(source);
  if (!at) return '';
  const rest = source.slice(at.index + 1);
  const next = /\n  (?:protected|private|public|readonly|constructor|get |set |@)/.exec(rest);
  return next ? rest.slice(0, next.index) : rest;
}

/** A template expression that shows visitor text: it names a visitor value or calls a member that reads one. */
function showsVisitorText(expression, source) {
  if (VISITOR.test(expression)) return true;
  const call = /^(\w+)\(\)$/.exec(expression.trim());
  return call !== null && VISITOR_SOURCE.test(memberBody(source, call[1]));
}

/** Every sink in the component templates under `app`, as "kind file match", sorted. */
export function scanTemplates(app) {
  const found = new Set();
  for (const path of files(app).filter((f) => f.endsWith('.ts') && !f.endsWith('.spec.ts'))) {
    const file = relative(app, path).split(sep).join('/');
    const source = readFileSync(path, 'utf8');
    const template = /template:\s*`([\s\S]*?)`/.exec(source)?.[1];
    if (!template) continue;
    for (const m of template.matchAll(/<(input|textarea)\b([^>]*)>/g)) {
      const type = /\btype="([^"]+)"/.exec(m[2])?.[1] ?? 'text';
      if (!NOT_TEXT.has(type)) found.add(`field ${file} ${/\bid="([^"]+)"/.exec(m[2])?.[1] ?? '(no id)'}`);
    }
    for (const m of template.matchAll(/\{\{\s*([^}]+?)\s*\}\}/g)) if (showsVisitorText(m[1], source)) found.add(`shown ${file} ${m[1]}`);
    for (const m of template.matchAll(/\[((?:attr\.)?(?:aria-label|title|alt))\]="([^"]+)"/g)) if (showsVisitorText(m[2], source)) found.add(`shown ${file} [${m[1]}] ${m[2]}`);
  }
  return [...found].sort();
}

export const loadRegistry = (path = join(HERE, 'text-sinks.json')) => JSON.parse(readFileSync(path, 'utf8')).sinks;

const key = (s) => `${s.kind} ${s.file} ${s.match}`;

/** Template sinks missing from the registry, registry entries whose template place is gone, and malformed entries. */
export function checkRegistry(registry, scanned) {
  const listed = new Set(registry.map(key));
  const present = new Set(scanned);
  const problems = [];
  const ids = new Set();
  for (const s of registry) {
    if (ids.has(s.id)) problems.push(`duplicate id ${s.id}`);
    ids.add(s.id);
    if (!s.route?.startsWith('/') || !s.selector) problems.push(`${s.id} needs a route and a selector`);
  }
  return {
    missing: scanned.filter((s) => !listed.has(s)),
    stale: registry.filter((s) => TEMPLATE_KINDS.has(s.kind) && !present.has(key(s))).map(key),
    problems,
  };
}

/** The corpus with generated entries built (capped like the component tests). */
export function loadCorpus(path = resolve(HERE, '../../contracts/hostile-inputs.json')) {
  return JSON.parse(readFileSync(path, 'utf8')).entries.map((e) => ({
    ...e,
    value: e.value ?? e.generate.repeat.repeat(Math.min(e.generate.times, GENERATED_CAP)),
  }));
}

/** A field takes every entry. A place that shows stored text only gets what its field stores (SPEC.md 5.5). */
export function valuesFor(sink, corpus) {
  if (sink.kind === 'field') return corpus;
  if (sink.value === 'name' || sink.value === 'email') return corpus.filter((e) => e.expect[sink.value] === 'stored_as_text');
  return corpus;
}

/** One entry per corpus category: sinks behind a booking write stay inside booking_create 10/min (SPEC.md 5.4, D-28). */
export function serverSample(entries) {
  const seen = new Map();
  for (const e of entries) if (!seen.has(e.category)) seen.set(e.category, e);
  return [...seen.values()];
}

/**
 * Runs the corpus through every sink of the registry. `reach[id](page, value)` enters the value at the sink or opens the place
 * that shows it (the Playwright spec writes these). After each one the page flag and the CSP violations are read, and a sink that
 * shows text must show the value as typed. Returns { failures, runs }; throws before any work when the registry or `reach` is
 * incomplete. `app` is the Angular app folder to scan (null skips the scan, for a partial registry).
 */
export async function runCorpusThroughSinks(page, { registry, corpus, reach, app = resolve(HERE, '../src/app') }) {
  if (app) {
    const { missing, stale, problems } = checkRegistry(registry, scanTemplates(app));
    const wrong = [...missing.map((m) => `not in the registry: ${m}`), ...stale.map((s) => `gone from the templates: ${s}`), ...problems];
    if (wrong.length > 0) throw new Error(`text-sinks.json is out of date:\n${wrong.join('\n')}`);
  }
  const unreachable = registry.filter((s) => typeof reach[s.id] !== 'function').map((s) => s.id);
  if (unreachable.length > 0) throw new Error(`no reach action for: ${unreachable.join(', ')}`);
  await page.addInitScript(GUARD_SCRIPT);
  const failures = [];
  let runs = 0;
  for (const sink of registry) {
    const values = valuesFor(sink, corpus);
    for (const entry of sink.stored ? serverSample(values) : values) {
      runs++;
      const at = `${sink.id} ${entry.id}`;
      try {
        await reach[sink.id](page, entry.value, entry);
      } catch (error) {
        failures.push(`${at}: ${error instanceof Error ? error.message : String(error)}`);
        continue;
      }
      const state = await page.evaluate(() => ({ pwned: window.__pwned, violations: window.__violations ?? [] }));
      if (state.pwned !== undefined) failures.push(`${at}: window.__pwned was set`);
      if (state.violations.length > 0) failures.push(`${at}: CSP violation ${state.violations.join('; ')}`);
      if (sink.kind === 'shown' && sink.exact !== false) {
        const texts = await page.locator(sink.selector).allInnerTexts();
        const typed = (sink.value === 'name' ? (entry.expect.stored_name ?? entry.value) : entry.value).normalize('NFC').trim();
        if (!texts.some((t) => t.includes(typed))) failures.push(`${at}: the value is not shown as typed`);
      }
    }
  }
  return { failures, runs };
}
