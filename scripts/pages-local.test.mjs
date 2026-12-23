// F-DEMO-01 and F-DEMO-02: the Pages workflow, the demo base href and scripts/run-local.sh (batch 2.5).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const pages = readFileSync('.github/workflows/pages.yml', 'utf8');
const script = readFileSync('scripts/run-local.sh', 'utf8');
const decisions = readFileSync('DECISIONS.md', 'utf8');

// The text of one job: from "  name:" to the next job or the end.
function job(text, name) {
  const jobs = text.slice(text.indexOf('\njobs:\n'));
  const m = new RegExp(`\\n  ${name}:\\n([\\s\\S]*?)(?=\\n  [a-z-]+:\\n|$)`).exec(jobs);
  assert.ok(m, `job ${name} not found`);
  return m[1];
}

test('T-DEMO-001: the three recorded Pages Actions are used by SHA', () => {
  for (const action of ['actions/configure-pages', 'actions/upload-pages-artifact', 'actions/deploy-pages']) {
    const row = new RegExp(`\\| ${action} \\| (v[\\d.]+) \\| ([0-9a-f]{40}) \\|`).exec(decisions);
    assert.ok(row, `${action} is not in the DECISIONS.md table`);
    assert.ok(pages.includes(`${action}@${row[2]}`), `${action} is not pinned to ${row[2]}`);
  }
});

test('T-DEMO-001: pages write and id-token write are set on the deploy job only', () => {
  const deploy = job(pages, 'deploy');
  assert.match(deploy, /pages: write/);
  assert.match(deploy, /id-token: write/);
  assert.doesNotMatch(job(pages, 'build'), /(pages|id-token): write/);
  assert.doesNotMatch(pages.slice(0, pages.indexOf('\njobs:\n')), /(pages|id-token): write/);
});

test('T-DEMO-001: the workflow builds the demo configuration and uploads its folder', () => {
  const build = job(pages, 'build');
  assert.match(build, /npm run build:demo/);
  assert.match(build, /path: frontend\/dist\/demo\/browser/);
});

test('T-DEMO-003: the demo build has the repository base href and the workflow passes the Pages base path', () => {
  const angular = JSON.parse(readFileSync('frontend/angular.json', 'utf8'));
  const demo = angular.projects.studio.architect.build.configurations.demo;
  assert.equal(demo.baseHref, '/studio-booking/');
  assert.match(job(pages, 'build'), /--base-href "\$BASE_PATH\/"/);
});

test('T-DEMO-004: run-local.sh handles run, down and reset', () => {
  for (const word of ['run', 'down', 'reset']) assert.match(script, new RegExp(`^  ${word}\\) `, 'm'), `no case for ${word}`);
});

// A copy of the script in a scratch repository, so down and reset act on a scratch .local/ folder.
function scratch() {
  const root = mkdtempSync(join(tmpdir(), 'run-local-'));
  mkdirSync(join(root, 'scripts'));
  mkdirSync(join(root, 'backend', '.local'), { recursive: true });
  mkdirSync(join(root, '.local', 'venv'), { recursive: true });
  cpSync('scripts/run-local.sh', join(root, 'scripts', 'run-local.sh'));
  writeFileSync(join(root, '.local', 'run.env'), 'DJANGO_SECRET_KEY=scratch\n');
  writeFileSync(join(root, 'backend', '.local', 'db.sqlite3'), '');
  return root;
}
const runScript = (root, args, input) => spawnSync('bash', [join(root, 'scripts', 'run-local.sh'), ...args], { input, encoding: 'utf8' });

test('T-DEMO-004: down with no server started says so and exits 0', () => {
  const r = runScript(scratch(), ['down'], '');
  assert.equal(r.status, 0);
  assert.match(r.stdout, /no server was started/);
});

test('T-DEMO-004: reset asks first and keeps everything when the answer is not yes', () => {
  const root = scratch();
  const r = runScript(root, ['reset'], 'n\n');
  assert.equal(r.status, 0);
  assert.match(r.stdout, /Delete/);
  assert.ok(existsSync(join(root, '.local', 'run.env')));
  assert.ok(existsSync(join(root, 'backend', '.local', 'db.sqlite3')));
  const none = runScript(root, ['reset'], '');
  assert.ok(existsSync(join(root, '.local', 'run.env')), 'no answer at all must not delete');
  assert.equal(none.status, 0);
});

test('T-DEMO-004: reset deletes .local/ after a yes and prints what it removed', () => {
  const root = scratch();
  const r = runScript(root, ['reset'], 'y\n');
  assert.equal(r.status, 0);
  assert.ok(!existsSync(join(root, '.local')));
  assert.ok(!existsSync(join(root, 'backend', '.local')));
  assert.match(r.stdout, /removed .*\.local/);
  assert.match(r.stdout, /removed .*backend\/\.local/);
});

test('T-DEMO-004: an unknown subcommand prints the usage and fails', () => {
  const r = runScript(scratch(), ['nonsense'], '');
  assert.notEqual(r.status, 0);
  assert.match(r.stderr, /usage: scripts\/run-local\.sh \[run\|down\|reset\]/);
});

test('T-DEMO-004: a failing step stops the script and names the step', () => {
  const r = runScript(scratch(), ['run'], '');
  assert.notEqual(r.status, 0);
  assert.match(r.stderr, /step failed: /);
});

test('T-DEMO-005: secrets are written only below .local/ and the secret key is never printed', () => {
  assert.match(script, /^LOCAL="\$ROOT\/\.local"$/m);
  assert.match(script, /^ENV_FILE="\$LOCAL\/run\.env"$/m);
  const lines = script.split('\n');
  lines.forEach((line, i) => {
    if (/^\s*#/.test(line)) return;
    if (/SECRET_KEY/.test(line)) {
      assert.match(line, /^\s*echo "DJANGO_SECRET_KEY=\$\(new_secret\)"$/, `line ${i + 1} touches the secret key`);
      assert.match(lines.slice(i, i + 6).join('\n'), /\} > "\$ENV_FILE"/, 'the key is written to the env file only');
    }
  });
  assert.doesNotMatch(script.replace(/DJANGO_SECRET_KEY=\$\(new_secret\)/, ''), /echo[^\n]*\$\{?DJANGO_SECRET_KEY/);
  assert.match(readFileSync('.gitignore', 'utf8'), /^\.local\/$/m);
});

test('T-DEMO-006: the script waits for /api/v1/health/ before it prints the address', () => {
  const wait = script.indexOf('/api/v1/health/');
  const printed = script.indexOf('Running at');
  assert.ok(wait > 0 && printed > wait);
  assert.match(script, /curl -fsS "http:\/\/\$HOST:\$PORT\/api\/v1\/health\/"/);
  assert.match(script, /did not answer on \/api\/v1\/health\//);
});
