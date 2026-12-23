// NF-PERF-01: print the size in bytes of each initial file of a build and the total; fail above a budget.
// Initial files are the ones index.html loads at once: scripts, stylesheets and module preloads (lazy chunks are not).
// Usage: bundle-size.mjs <build folder> [--budget <file with {"initialTotalBytes": n}>]
import { readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { isMain, report } from './lib.mjs';

export function initialFiles(indexHtml) {
  const files = [];
  const add = (href) => { if (href && !/^[a-z]+:|^\/\//i.test(href) && !files.includes(href)) files.push(href); };
  const tags = [...indexHtml.matchAll(/<(script|link)\b[^>]*>/gi)];
  for (const [tag, name] of tags) {
    if (name.toLowerCase() === 'script') add(/\bsrc="([^"]*)"/.exec(tag)?.[1]);
    else if (/\brel="(stylesheet|modulepreload)"/.test(tag)) add(/\bhref="([^"]*)"/.exec(tag)?.[1]);
  }
  return files;
}

export function measure(dir) {
  const files = initialFiles(readFileSync(join(dir, 'index.html'), 'utf8')).map((name) => ({ name, bytes: statSync(join(dir, name)).size }));
  return { files, total: files.reduce((sum, f) => sum + f.bytes, 0) };
}

export function checkBudget(total, budget) {
  return total > budget ? [`the initial total of ${total} bytes is above the budget of ${budget} bytes`] : [];
}

if (isMain(import.meta.url)) {
  const args = process.argv.slice(2);
  const dir = args[0];
  const at = args.indexOf('--budget');
  let problems = [];
  if (!dir) problems = ['give the build folder'];
  else {
    try {
      const { files, total } = measure(dir);
      for (const f of files) console.log(`${f.name.padEnd(28)} ${f.bytes} bytes`);
      console.log(`${'total'.padEnd(28)} ${total} bytes`);
      if (at > 0) {
        const budget = JSON.parse(readFileSync(args[at + 1], 'utf8')).initialTotalBytes;
        if (!(Number.isInteger(budget) && budget > 0)) problems = [`${args[at + 1]} needs a positive whole number initialTotalBytes`];
        else problems = checkBudget(total, budget);
      }
    } catch (e) {
      problems = [`${e.message.replace(/^ENOENT: no such file or directory, open '.*\/(index\.html)'$/, 'cannot read $1')}`];
    }
  }
  process.exitCode = report('bundle-size', problems);
}
