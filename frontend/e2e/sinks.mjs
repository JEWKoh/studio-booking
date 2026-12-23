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
    if (!PAGES.includes(s.pages)) problems.push(`${s.id} needs pages "one" or "per-value", not ${JSON.stringify(s.pages)}`);
  }
  const byId = new Map(registry.map((s) => [s.id, s]));
  for (const s of registry) {
    if (s.sharesPassWith === undefined) continue;
    const lead = byId.get(s.sharesPassWith);
    if (!lead) problems.push(`${s.id} shares its pass with ${s.sharesPassWith}, which is not in the registry`);
    else if (lead.sharesPassWith !== undefined) problems.push(`${s.id} shares its pass with ${lead.id}, which itself shares a pass`);
    else {
      for (const field of SHARED) {
        if (s[field] !== lead[field]) problems.push(`${s.id} cannot share the pass of ${lead.id}: ${field} is ${JSON.stringify(s[field])}, not ${JSON.stringify(lead[field])}`);
      }
    }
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

/** The entries a sink takes: the whole corpus, or for a sink behind a booking write one entry per category (SPEC.md 5.4). */
export const entriesFor = (sink, corpus) => (sink.stored ? serverSample(valuesFor(sink, corpus)) : valuesFor(sink, corpus));

const FRAME_TAGS = ['header', 'nav', 'main', 'footer', 'h1'];
const PAGES = ['one', 'per-value'];
/** What sinks must have in common to share one pass: the same page, the same stored value, the same entries and the same way in. */
const SHARED = ['route', 'value', 'pages', 'stored'];

/**
 * What the run reads from the page after each value, in one call (page.evaluate(pageState)): the page flag (read, then deleted), the
 * CSP violations (read, then cleared) and a signature of the DOM. `active` lists whatever the app never ships, anywhere in the
 * document: inline script, iframe, object, embed, a base element other than the app's own (one `<base href="/">`), an on* attribute, srcdoc, and a javascript: or data:text/html address. `frame`
 * counts header, nav, main, footer and h1. Self-contained, because Playwright sends the function body into the page; `win` is the
 * window of the page (a stand-in in the Node tests).
 */
export function pageState(win = window) {
  const pwned = win.__pwned;
  delete win.__pwned;
  const violations = (win.__violations ?? []).splice(0);
  const urlNames = ['href', 'src', 'action', 'formaction', 'xlink:href'];
  const frame = { header: 0, nav: 0, main: 0, footer: 0, h1: 0 };
  const active = new Set();
  const bases = [];
  for (const el of Array.from(win.document.querySelectorAll('*'))) {
    const tag = el.localName;
    const attributes = Array.from(el.attributes);
    if (tag in frame) frame[tag] += 1;
    if (tag === 'script' && !attributes.some((a) => a.name === 'src')) active.add('script');
    if (['iframe', 'object', 'embed'].includes(tag)) active.add(tag);
    if (tag === 'base') bases.push(attributes.find((a) => a.name.toLowerCase() === 'href')?.value);
    for (const attribute of attributes) {
      const name = attribute.name.toLowerCase();
      const value = String(attribute.value).trim().toLowerCase();
      if (name.startsWith('on') || name === 'srcdoc') active.add(`${tag}[${name}]`);
      else if (urlNames.includes(name) && value.startsWith('javascript:')) active.add(`${tag}[${name}=javascript:]`);
      else if (urlNames.includes(name) && value.startsWith('data:text/html')) active.add(`${tag}[${name}=data:text/html]`);
    }
  }
  if (bases.length > 1 || bases.some((href) => href !== '/')) active.add('base');
  return { pwned, violations, signature: { active: [...active].sort(), frame } };
}

const messageOf = (error) => (error instanceof Error ? error.message : String(error));
const frameText = (frame) => FRAME_TAGS.map((t) => `${t} ${frame[t]}`).join(', ');

/** A reach action is { open?(page), enter(page, value, entry) }; `open` is needed by a sink that takes its values on one page. */
const hasReach = (reach, sink) => typeof reach?.enter === 'function' && (sink.pages !== 'one' || typeof reach.open === 'function');

/**
 * Runs the corpus through every sink of the registry. `reach[id].enter(page, value, entry)` enters the value at the sink or opens the
 * place that shows it; for a sink with pages "one" `reach[id].open(page)` goes to the page first, once, and every value is entered on
 * that page in turn. Each value is judged alone: the page flag, a dialog, a CSP violation, the DOM signature (pageState) and, for a
 * sink that shows text, the text as typed. Returns { failures, runs, opens, results }, where results[sink][entry] is "shown as text",
 * "checked" or "failed: <problems>". A sink with `sharesPassWith` (text-sinks.json) takes no pass of its own: the pass of the lead sink
 * is its pass (the same page, the same values entered once, the same page state), and each member gets a result for every entry,
 * with its own text check if it has one. `opens` counts passes, `runs` counts every sink and entry result. Throws before any work when the registry or `reach` is incomplete. `app` is the Angular app
 * folder to scan (null skips the scan, for a partial registry).
 */
export async function runCorpusThroughSinks(page, { registry, corpus, reach, app = resolve(HERE, '../src/app') }) {
  if (app) {
    const { missing, stale, problems } = checkRegistry(registry, scanTemplates(app));
    const wrong = [...missing.map((m) => `not in the registry: ${m}`), ...stale.map((s) => `gone from the templates: ${s}`), ...problems];
    if (wrong.length > 0) throw new Error(`text-sinks.json is out of date:\n${wrong.join('\n')}`);
  }
  const unreachable = registry.filter((s) => !PAGES.includes(s.pages) || !hasReach(reach[s.id], s)).map((s) => s.id);
  if (unreachable.length > 0) throw new Error(`no reach action for: ${unreachable.join(', ')}`);
  await page.addInitScript(GUARD_SCRIPT);
  const dialogs = [];
  const onDialog = (dialog) => {
    dialogs.push(`dialog opened (${dialog.type()}: ${dialog.message()})`);
    Promise.resolve(dialog.dismiss()).catch(() => undefined);
  };
  page.on('dialog', onDialog);
  const failures = [];
  const results = {};
  let runs = 0;
  let opens = 0;
  try {
    for (const sink of registry) {
      if (sink.sharesPassWith !== undefined) continue;
      const group = [sink, ...registry.filter((s) => s.sharesPassWith === sink.id)];
      const entries = entriesFor(sink, corpus);
      for (const member of group.slice(1)) {
        const same = entriesFor(member, corpus);
        if (reach[member.id] !== reach[sink.id] || same.length !== entries.length || same.some((e, i) => e.id !== entries[i].id)) {
          throw new Error(`${member.id} cannot share the pass of ${sink.id}: not the same reach action and entries`);
        }
      }
      for (const member of group) results[member.id] = {};
      // The page-wide problems count for every sink of the pass; a text check is the sink's own.
      const record = (entry, problems, own = () => []) => {
        for (const member of group) {
          const all = [...problems, ...own(member)];
          runs++;
          for (const problem of all) failures.push(`${member.id} ${entry.id}: ${problem}`);
          results[member.id][entry.id] = all.length > 0 ? `failed: ${all.join('; ')}` : member.kind === 'shown' && member.exact !== false ? 'shown as text' : 'checked';
        }
      };
      let baseline = null;
      if (sink.pages === 'one') {
        opens++;
        try {
          await reach[sink.id].open(page);
          baseline = (await page.evaluate(pageState)).signature.frame;
          dialogs.length = 0;
        } catch (error) {
          for (const entry of entries) record(entry, [`could not open the page: ${messageOf(error)}`]);
          continue;
        }
      }
      for (const entry of entries) {
        const problems = [];
        let entered = true;
        try {
          await reach[sink.id].enter(page, entry.value, entry);
        } catch (error) {
          entered = false;
          problems.push(messageOf(error));
        }
        let state = null;
        try {
          state = await page.evaluate(pageState);
        } catch (error) {
          problems.push(`could not read the page: ${messageOf(error)}`);
        }
        problems.push(...dialogs.splice(0));
        if (state) {
          if (state.pwned !== undefined) problems.push('window.__pwned was set');
          if (state.violations.length > 0) problems.push(`CSP violation ${state.violations.join('; ')}`);
          if (state.signature.active.length > 0) problems.push(`the page holds what the app never ships: ${state.signature.active.join(', ')}`);
          if (baseline === null && entered) baseline = state.signature.frame;
          if (baseline !== null && FRAME_TAGS.some((t) => state.signature.frame[t] !== baseline[t])) {
            problems.push(`the page frame changed (${frameText(baseline)} became ${frameText(state.signature.frame)})`);
          }
        }
        const texts = new Map();
        if (entered && state) {
          for (const member of group.filter((m) => m.kind === 'shown' && m.exact !== false)) {
            try {
              const found = await page.locator(member.selector).allInnerTexts();
              const typed = (member.value === 'name' ? (entry.expect.stored_name ?? entry.value) : entry.value).normalize('NFC').trim();
              if (!found.some((t) => t.includes(typed))) texts.set(member.id, 'the value is not shown as typed');
            } catch (error) {
              texts.set(member.id, `could not read the text: ${messageOf(error)}`);
            }
          }
        }
        record(entry, problems, (member) => (texts.has(member.id) ? [texts.get(member.id)] : []));
      }
    }
  } finally {
    page.off('dialog', onDialog);
  }
  return { failures, runs, opens, results };
}

/**
 * Problems of the record T-SEC-051 wrote (`corpus.sinks` of proof-report.json) for the sinks of `registry`: no record, a sink or an
 * entry without a result, a failed result, and a sink that shows text with a result that did not read the text back. Nothing is skipped silently.
 */
export function corpusProblems(record, { registry, corpus }) {
  if (record === null || record === undefined || typeof record !== 'object' || Object.keys(record).length === 0) {
    return ['no record of the corpus run: T-SEC-051 has to run first and write corpus.sinks into proof-report.json'];
  }
  const problems = [];
  for (const sink of registry) {
    for (const entry of entriesFor(sink, corpus)) {
      const result = record[sink.id]?.[entry.id];
      const at = `${sink.id} ${entry.id}`;
      if (typeof result !== 'string') problems.push(`${at}: no result in the record of T-SEC-051`);
      else if (result.startsWith('failed')) problems.push(`${at}: ${result}`);
      else if (sink.kind === 'shown' && sink.exact !== false && result !== 'shown as text') problems.push(`${at}: the result is "${result}", not "shown as text"`);
    }
  }
  return problems;
}
