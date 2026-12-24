// Part 9b close-out tests (batch 9b.9): the budget, the sources and the documents that state the Part 9b rules are checked by scripts, so a
// later edit that raises the budget without a decision, adds an outside origin, a font or a picture, or lets a document grow fails here.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';

const ROOT = resolve(import.meta.dirname, '..');
const read = (p) => readFileSync(join(ROOT, p), 'utf8');
const BASELINE = 314244; // the initial total of Part 9 (D-84 and PROGRESS.md of Part 9)
const LIMIT = Math.floor(BASELINE * 1.12); // 351953

function walk(dir, out = []) {
  for (const name of readdirSync(join(ROOT, dir))) {
    if (['node_modules', 'dist', '.angular', '.git'].includes(name)) continue;
    const path = join(dir, name);
    if (statSync(join(ROOT, path)).isDirectory()) walk(path, out);
    else out.push(path);
  }
  return out;
}

test('T-VIS-042: the budget file holds at most 12 percent over Part 9 and a decision names the bytes before and after', () => {
  assert.equal(LIMIT, 351953);
  const { initialTotalBytes } = JSON.parse(read('scripts/bundle-budget.json'));
  assert.ok(initialTotalBytes <= LIMIT, `${initialTotalBytes} is above ${LIMIT}`);
  if (initialTotalBytes > BASELINE) {
    const decisions = read('DECISIONS.md');
    const bodies = [...decisions.matchAll(/^### D-\d+ [^\n]*budget[^\n]*\n([\s\S]*?)(?=^### |$(?![\s\S]))/gim)].map((m) => m[1]);
    assert.ok(bodies.some((b) => b.includes(String(initialTotalBytes)) && b.includes(String(BASELINE))), `no budget decision names ${BASELINE} and ${initialTotalBytes}`);
  }
});

test('T-VIS-045: no outside origin, font file or new picture in the sources, and UX-REFINEMENT.md is at most 200 lines with Pass 2', () => {
  const files = walk('frontend/src').filter((f) => /\.(ts|html|css)$/.test(f) && !/\.spec\.ts$/.test(f) && !f.includes('/testing/') && !f.endsWith('generated.ts'));
  for (const file of files) {
    const text = read(file).replace(/xmlns="http:\/\/www\.w3\.org\/2000\/svg"/g, '');
    assert.doesNotMatch(text, /@import\s+url|url\(\s*["']?https?:|(?:src|href)=["']https?:/, `${file} loads from an outside origin`);
    assert.doesNotMatch(text, /@font-face/, `${file} declares a web font`);
  }
  const all = [...walk('frontend/src'), ...walk('frontend/public')];
  assert.deepEqual(all.filter((f) => /\.(woff2?|ttf|otf|eot)$/i.test(f)), []);
  assert.deepEqual(all.filter((f) => /\.(png|jpe?g|gif|webp|avif|bmp)$/i.test(f)), ['frontend/public/og-image.png']); // the social card of Part 8, no new picture
  const text = read('docs/UX-REFINEMENT.md');
  assert.ok(text.trimEnd().split('\n').length <= 200, 'more than 200 lines');
  const pass2 = text.split(/^## Pass 2/m)[1];
  assert.ok(pass2, 'a section "Pass 2"');
  const lines = pass2.split('\n').filter((l) => /^\| ?(10|[1-9]) \|/.test(l));
  assert.equal(lines.length, 10, 'one line for each of the 10 components');
  assert.match(pass2, /not verified|unverified/i);
  assert.ok(!text.includes('\u2014'), 'an em dash');
});
