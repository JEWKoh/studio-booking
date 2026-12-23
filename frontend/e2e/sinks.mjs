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
    for (const part of ['setup', 'perEntry']) problems.push(...costProblems(s.id, part, s[part]));
  }
  const byId = new Map(registry.map((s) => [s.id, s]));
  registry.forEach((s, index) => {
    if (s.reusesBookingsOf !== undefined) {
      const lead = byId.get(s.reusesBookingsOf);
      if (!lead || registry.indexOf(lead) >= index) problems.push(`${s.id} reuses the bookings of ${s.reusesBookingsOf}, which is not an earlier sink of the registry`);
      else if (lead.reusesBookingsOf !== undefined || lead.value !== s.value || lead.pages !== s.pages) {
        problems.push(`${s.id} cannot reuse the bookings of ${lead.id}: it needs the same value and pages, and a lead that makes its own bookings`);
      } else if (Object.keys(s.perEntry ?? {}).length > 0 || Object.keys(s.setup ?? {}).length > 0) problems.push(`${s.id} reuses bookings, so it has no calls of its own`);
    }
    try {
      if (s.stored === true && !isLimited(s, registry)) problems.push(`${s.id} is stored but no scope of its calls is limited, so it would not be sampled`);
    } catch {
      // the reusesBookingsOf problem above already names it
    }
  });
  for (const s of registry) {
    if (s.sharesPassWith === undefined) continue;
    const lead = byId.get(s.sharesPassWith);
    if (!lead) problems.push(`${s.id} shares its pass with ${s.sharesPassWith}, which is not in the registry`);
    else if (lead.sharesPassWith !== undefined) problems.push(`${s.id} shares its pass with ${lead.id}, which itself shares a pass`);
    else {
      for (const field of SHARED) {
        if (s[field] !== lead[field]) problems.push(`${s.id} cannot share the pass of ${lead.id}: ${field} is ${JSON.stringify(s[field])}, not ${JSON.stringify(lead[field])}`);
      }
      if (Object.keys(s.perEntry ?? {}).length > 0 || Object.keys(s.setup ?? {}).length > 0) problems.push(`${s.id} shares the pass of ${lead.id}, so it has no calls of its own`);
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

/** The scopes of SPEC.md 5.4 with a limit of 30 per minute or less (a node test compares this set with the table). */
export const LIMITED_SCOPES = new Set(['discount_apply', 'booking_create', 'booking_lookup', 'booking_change', 'quote']);
/** The scopes a sink cost may name, and `pageLoads` (page loads of the sink, each PAGE_READS catalog reads in sink-reach.ts). */
export const COST_KEYS = new Set([...LIMITED_SCOPES, 'catalog_read', 'pageLoads']);

function costProblems(id, part, cost) {
  if (cost === null || typeof cost !== 'object' || Array.isArray(cost)) return [`${id} needs ${part}: an object of calls per scope (text-sinks.json)`];
  return Object.entries(cost).flatMap(([scope, n]) => [
    ...(COST_KEYS.has(scope) ? [] : [`${id} ${part} names the unknown scope ${scope}`]),
    ...(Number.isInteger(n) && n > 0 ? [] : [`${id} ${part} ${scope} is not a positive whole number`]),
  ]);
}

/**
 * A sink is limited when a call it makes for each entry uses a scope of LIMITED_SCOPES; a sink with `reusesBookingsOf` is limited like
 * the sink whose bookings it reuses. `registry` is needed only for such a sink.
 */
export function isLimited(sink, registry) {
  let lead = sink;
  if (sink.reusesBookingsOf !== undefined) {
    lead = registry?.find((s) => s.id === sink.reusesBookingsOf);
    if (!lead) throw new Error(`${sink.id} reuses the bookings of ${sink.reusesBookingsOf}, which is not in the registry`);
  }
  return [sink, lead].some((s) => Object.keys(s.perEntry ?? {}).some((scope) => LIMITED_SCOPES.has(scope)));
}

/** One entry per corpus category (the first of each): a representative set for a sink behind a limited scope (SPEC.md 5.4, D-28, D-79). */
export function sampleFor(entries) {
  const seen = new Map();
  for (const e of entries) if (!seen.has(e.category)) seen.set(e.category, e);
  return [...seen.values()];
}
export const serverSample = sampleFor;

/** The entries a sink takes: everything it stores or refuses alike, or for a limited sink the first entry of each category. */
export const entriesFor = (sink, corpus, registry) => (isLimited(sink, registry) ? sampleFor(valuesFor(sink, corpus)) : valuesFor(sink, corpus));

/** "full", or "sampled (n of total)": how much of the values of a sink it runs (written into proof-report.json). */
export function modeOf(sink, corpus, registry) {
  const n = entriesFor(sink, corpus, registry).length;
  const total = valuesFor(sink, corpus).length;
  return isLimited(sink, registry) ? `sampled (${n} of ${total})` : 'full';
}

// ---------------------------------------------------------------------------------------------------------------------
// K-8.9.1: is the place of a sink there when the page opens? A sink whose element sits inside an @if, @else, @case or @default block, or
// inside a <details> that is not open, is revealed by something first (a click, the page's own load, an action of the reach). The registry
// records that in `reveal`; checkReveals fails while a hidden place has none, and a click has the role and name of the control to press.

/** The last id or class of a selector (the element the sink reads), as { attribute, token }, or null for a tag-only selector. */
function selectorToken(selector) {
  const tokens = [...selector.matchAll(/([#.])([\w-]+)/g)];
  const last = tokens.at(-1);
  return last ? { attribute: last[1] === '#' ? 'id' : 'class', token: last[2] } : null;
}

/** Where the first element with `token` starts in `template`, or -1. */
function placeOf(template, { attribute, token }) {
  const pattern = attribute === 'id' ? new RegExp(`\\bid="${token}"`) : new RegExp(`\\bclass="(?:[^"]*\\s)?${token}(?:\\s[^"]*)?"`);
  return template.search(pattern);
}

/**
 * True when the position `at` of `template` sits inside a block that may not render: an @if, @else, @case or @default block of the
 * Angular control flow, or a <details> without `open`. (@for and @switch alone do not hide a place.) Tags are skipped as a whole, so a
 * brace inside an attribute or {{ }} is not read as a block.
 */
export function isHiddenAt(template, at) {
  const blocks = [];
  const details = [];
  let i = 0;
  while (i < at) {
    const c = template[i];
    if (c === '<') {
      let j = i + 1;
      for (let quote = null; j < template.length && (quote !== null || template[j] !== '>'); j++) {
        if (quote === null && (template[j] === '"' || template[j] === "'")) quote = template[j];
        else if (quote !== null && template[j] === quote) quote = null;
      }
      const tag = template.slice(i, j + 1);
      if (/^<details\b/.test(tag) && !/\sopen\b/.test(tag) && !tag.endsWith('/>')) details.push(true);
      else if (/^<\/details\s*>/.test(tag)) details.pop();
      i = j + 1;
    } else if (template.startsWith('{{', i)) {
      i = template.indexOf('}}', i) + 2 || template.length;
    } else if (c === '@') {
      const open = /^@(if|else if|else|case|default|for|switch|empty|defer|placeholder|loading)\b/.exec(template.slice(i));
      if (open) {
        // Skip the condition in parentheses, then the brace that opens the block.
        let j = i + open[0].length;
        let depth = 0;
        for (; j < template.length; j++) {
          if (template[j] === '(') depth++;
          else if (template[j] === ')') depth--;
          else if (template[j] === '{' && depth === 0) break;
        }
        blocks.push(['if', 'else if', 'else', 'case', 'default'].includes(open[1]));
        i = j + 1;
      } else i++;
    } else if (c === '}') {
      blocks.pop();
      i++;
    } else i++;
  }
  return blocks.some(Boolean) || details.length > 0;
}

const REVEAL_BY = ['click', 'load', 'action'];

/**
 * Problems of the `reveal` records of the registry against the templates under `app`: a template sink whose place is hidden by an @if,
 * a @case, a @default or a closed <details> and has no `reveal`; a `reveal` with an unknown `by`, without a `step` text, or a click
 * without the role and the exact name of a control that the template has. `reveal.by` is "click" (the reach clicks the control first,
 * sink-reach.ts opens() ), "load" (the page shows it after its own load, the reach waits for the selector) or "action" (it shows after
 * an action the reach makes anyway, named in `step`).
 */
export function checkReveals(registry, app) {
  const problems = [];
  for (const s of registry) {
    const source = s.file.endsWith('.ts') ? join(app, s.file) : null;
    const template = source ? /template:\s*`([\s\S]*?)`/.exec(readFileSync(source, 'utf8'))?.[1] : undefined;
    if (template === undefined) continue;
    const token = selectorToken(s.selector);
    const at = token ? placeOf(template, token) : -1;
    if (at >= 0 && isHiddenAt(template, at) && s.reveal === undefined) {
      problems.push(`${s.id}: ${s.selector} sits inside an @if, @case, @default or closed <details> of ${s.file}, so the sink needs a "reveal" record (the open step of its reach action)`);
    }
    if (s.reveal === undefined) continue;
    if (!REVEAL_BY.includes(s.reveal.by)) problems.push(`${s.id}: reveal.by must be one of ${REVEAL_BY.join(', ')}`);
    if (typeof s.reveal.step !== 'string' || s.reveal.step.length < 5) problems.push(`${s.id}: reveal needs a step that says what shows the place`);
    if (s.reveal.by === 'click') {
      const { role, name } = s.reveal;
      if (!['button', 'link', 'tab'].includes(role) || typeof name !== 'string' || name === '') problems.push(`${s.id}: a click reveal needs a role (button, link or tab) and the name of the control`);
      else if (!template.includes(`>${name}</`)) problems.push(`${s.id}: no ${role} named "${name}" in the template of ${s.file}`);
    }
  }
  return problems;
}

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

/**
 * True when one of the texts read from the page holds `typed` (already NFC and trimmed). The page text is normalised to NFC too: the
 * review page shows the draft from localStorage as typed (decomposed "Ame" + U+0301 + "lie"), the confirmation and manage pages show
 * the server's NFC text, and the visitor sees the same word. Other characters, a shortened text, escaped markup or a missing value still fail.
 */
export const shownAsTyped = (found, typed) => found.some((t) => t.normalize('NFC').includes(typed));

const messageOf = (error) => (error instanceof Error ? error.message : String(error));
const frameText = (frame) => FRAME_TAGS.map((t) => `${t} ${frame[t]}`).join(', ');

/** A reach action is { open?(page), enter(page, value, entry) }; `open` is needed by a sink that takes its values on one page. */
const hasReach = (reach, sink) => typeof reach?.enter === 'function' && (sink.pages !== 'one' || typeof reach.open === 'function');

/**
 * Runs the corpus through every sink of the registry. `reach[id].enter(page, value, entry)` enters the value at the sink or opens the
 * place that shows it; for a sink with pages "one" `reach[id].open(page)` goes to the page first, once, and every value is entered on
 * that page in turn. Each value is judged alone: the page flag, a dialog, a CSP violation, the DOM signature (pageState) and, for a
 * sink that shows text, the text as typed. Returns { failures, runs, opens, results, modes }, where results[sink][entry] is "shown as text",
 * "checked" or "failed: <problems>". A sink with `sharesPassWith` (text-sinks.json) takes no pass of its own: the pass of the lead sink
 * is its pass (the same page, the same values entered once, the same page state), and each member gets a result for every entry,
 * with its own text check if it has one. `modes[sink]` is "full" or "sampled (n of total)" (modeOf). `log(line)` is called when a pass starts and
 * when it ends (also when it cannot open), with the sink, the number of entries and the seconds it took. `opens` counts passes, `runs` counts every sink and entry result. Throws before any work when the registry or `reach` is incomplete. `app` is the Angular app
 * folder to scan (null skips the scan, for a partial registry).
 */
export async function runCorpusThroughSinks(page, { registry, corpus, reach, app = resolve(HERE, '../src/app'), log = (_line) => {}, now = () => Date.now() }) {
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
  const modes = Object.fromEntries(registry.map((s) => [s.id, modeOf(s, corpus, registry)]));
  let runs = 0;
  let opens = 0;
  try {
    for (const sink of registry) {
      if (sink.sharesPassWith !== undefined) continue;
      const group = [sink, ...registry.filter((s) => s.sharesPassWith === sink.id)];
      const entries = entriesFor(sink, corpus, registry);
      for (const member of group.slice(1)) {
        const same = entriesFor(member, corpus, registry);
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
      const label = group.length > 1 ? `${sink.id} (shared with ${group.slice(1).map((m) => m.id).join(', ')})` : sink.id;
      const started = now();
      log(`sink ${label} start: ${entries.length} entries`);
      try {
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
                if (!shownAsTyped(found, typed)) texts.set(member.id, 'the value is not shown as typed');
              } catch (error) {
                texts.set(member.id, `could not read the text: ${messageOf(error)}`);
              }
            }
          }
          record(entry, problems, (member) => (texts.has(member.id) ? [texts.get(member.id)] : []));
        }
      } finally {
        log(`sink ${label} done: ${entries.length} entries, ${((now() - started) / 1000).toFixed(1)} s`);
      }
    }
  } finally {
    page.off('dialog', onDialog);
  }
  return { failures, runs, opens, results, modes };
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
    for (const entry of entriesFor(sink, corpus, registry)) {
      const result = record[sink.id]?.[entry.id];
      const at = `${sink.id} ${entry.id}`;
      if (typeof result !== 'string') problems.push(`${at}: no result in the record of T-SEC-051`);
      else if (result.startsWith('failed')) problems.push(`${at}: ${result}`);
      else if (sink.kind === 'shown' && sink.exact !== false && result !== 'shown as text') problems.push(`${at}: the result is "${result}", not "shown as text"`);
    }
  }
  return problems;
}

/**
 * Problems of the sampling T-SEC-051 recorded (`corpus.modes` and `corpus.sinks` of proof-report.json): for every sink, every category
 * of its values has at least one entry with a result; its mode is "full" when it is not a limited sink (limited scopes: LIMITED_SCOPES) and
 * "sampled (n of total)" with the n it ran and the total it could have run when it is; a sink recorded as sampled that is not limited, a
 * limited sink recorded as full and a sink without a mode are problems. Nothing is skipped silently.
 */
export function samplingProblems(modes, results, { registry, corpus }) {
  if (modes === null || modes === undefined || typeof modes !== 'object' || Object.keys(modes).length === 0) {
    return ['no record of the sampling: T-SEC-051 has to run first and write corpus.modes into proof-report.json'];
  }
  const problems = [];
  const category = new Map(corpus.map((e) => [e.id, e.category]));
  for (const sink of registry) {
    const values = valuesFor(sink, corpus);
    const ran = Object.keys(results?.[sink.id] ?? {});
    const ranCategories = new Set(ran.map((id) => category.get(id)));
    for (const name of [...new Set(values.map((e) => e.category))].filter((c) => !ranCategories.has(c))) {
      problems.push(`${sink.id}: no entry of the category ${name} was run`);
    }
    const mode = modes[sink.id];
    const limited = isLimited(sink, registry);
    if (typeof mode !== 'string') problems.push(`${sink.id}: no mode recorded`);
    else if (!limited && mode !== 'full') problems.push(`${sink.id}: recorded as "${mode}" but it is not on the list of limited sinks (scopes ${[...LIMITED_SCOPES].join(', ')}), so it runs every value`);
    else if (limited && mode !== `sampled (${ran.length} of ${values.length})`) {
      problems.push(`${sink.id}: a limited sink is recorded as "${mode}", expected "sampled (${ran.length} of ${values.length})"`);
    } else if (!limited && ran.length !== values.length) problems.push(`${sink.id}: full, but ${ran.length} of ${values.length} values ran`);
  }
  return problems;
}
