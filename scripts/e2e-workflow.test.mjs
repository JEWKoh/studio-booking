// F-PROOF-09 to F-PROOF-12 (features/proof.feature): .github/workflows/e2e.yml, the restart check, the proof report and the proof branch job.
// The workflow itself runs only in GitHub Actions (workflow_dispatch) and has not run yet. Here the file is read line by line, and the
// logic it calls (scripts/proof-report.mjs, frontend/e2e/after-restart.mjs) runs in Node with stand-in files and a fake fetch.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { artifactProblems, buildReport, missingScreenshots, resultOf, STEPS, SWEEP_NAMES, validateReport } from './proof-report.mjs';
import { checkSurvival } from '../frontend/e2e/after-restart.mjs';
import { recordSurvival } from '../frontend/e2e/proof-lib.mjs';

const ROOT = resolve(import.meta.dirname, '..');
const workflow = readFileSync(join(ROOT, '.github/workflows/e2e.yml'), 'utf8');
const pkg = JSON.parse(readFileSync(join(ROOT, 'frontend/package.json'), 'utf8'));
const lines = workflow.split('\n');

/** The lines of one job, from "  <name>:" to the next job. */
function job(name) {
  const start = lines.findIndex((l) => l === `  ${name}:`);
  assert.notEqual(start, -1, `no job ${name}`);
  let end = lines.findIndex((l, i) => i > start && /^  [\w-]+:\s*$/.test(l));
  if (end === -1) end = lines.length;
  return lines.slice(start, end);
}
/** The text of the step called `name` in a job. */
function step(jobLines, name) {
  const at = jobLines.findIndex((l) => new RegExp(`^\\s*- name: ${name.replace(/[()]/g, '\\$&')}`).test(l));
  assert.notEqual(at, -1, `no step "${name}"`);
  const next = jobLines.findIndex((l, i) => i > at && /^\s*- (name|uses):/.test(l));
  return jobLines.slice(at, next === -1 ? jobLines.length : next).join('\n');
}
const stepNames = (jobLines) => jobLines.map((l) => /^\s*- name: (.+)$/.exec(l)?.[1]).filter(Boolean);
const index = (text, pattern) => text.search(pattern);

function scratchProof(files = []) {
  const dir = mkdtempSync(join(tmpdir(), 'proof-'));
  for (const f of files) {
    mkdirSync(join(dir, f, '..'), { recursive: true });
    writeFileSync(join(dir, f), 'x');
  }
  return dir;
}

const WIDTHS = [320, 768, 1280];
const THEMES = ['light', 'dark'];
const allScreenshots = () => THEMES.flatMap((t) => WIDTHS.flatMap((w) => SWEEP_NAMES.map((n) => `screenshots/${t}-${w}-${n}.png`)));

test('T-PROOF-021: e2e.yml starts by hand and has the install, start, build, test, restart and survival steps in order', () => {
  assert.match(workflow, /^on:\n  workflow_dispatch:/m);
  const e2e = job('e2e').join('\n');
  const order = [
    /setup-node/, /setup-python/, /scripts\/run-local\.sh up/, /playwright install/, /npm run e2e\b(?!:)/,
    /run-local\.sh down/, /run-local\.sh up/, /npm run e2e:after-restart/,
  ];
  let last = -1;
  for (const pattern of order) {
    const at = e2e.slice(last + 1).search(pattern);
    assert.notEqual(at, -1, `${pattern} is missing or out of order`);
    last += at + 1;
  }
  const up = step(job('e2e'), 'Start the real server (tests scripts/run-local.sh)');
  assert.match(up, /run-local\.sh up/);
  assert.match(readFileSync(join(ROOT, 'scripts/run-local.sh'), 'utf8'), /migrate[\s\S]*seed[\s\S]*runserver/, 'run-local.sh migrates, seeds and starts the server');
  assert.match(readFileSync(join(ROOT, 'scripts/run-local.sh'), 'utf8'), /npm run build/);
});

test('T-PROOF-021: every step that can fail has an id and the report step names the failed step', () => {
  const e2e = job('e2e').join('\n');
  for (const id of ['up', 'health', 'flows', 'restart']) assert.match(e2e, new RegExp(`id: ${id}\\b`), `no step id ${id}`);
  const rep = step(job('e2e'), 'Write the proof report');
  assert.match(rep, /if: always\(\)/);
  for (const id of ['up', 'flows', 'restart']) assert.match(rep, new RegExp(`steps\\.${id}\\.outcome`));
  assert.equal(pkg.scripts['e2e:after-restart'], 'node e2e/after-restart.mjs');
  assert.equal(pkg.scripts.e2e, 'playwright test');
});

test('T-PROOF-022: the restart stops and starts the server and then reads the booking made before it', () => {
  const restart = step(job('e2e'), 'Restart the server and check the booking survived');
  assert.ok(index(restart, /run-local\.sh down/) < index(restart, /run-local\.sh up/));
  assert.ok(index(restart, /run-local\.sh up/) < index(restart, /e2e:after-restart/));
  assert.doesNotMatch(restart, /reset/, 'a reset would delete the database');
  assert.match(readFileSync(join(ROOT, 'scripts/run-local.sh'), 'utf8'), /Seed only a new database/);
});

test('T-PROOF-022: the survival check finds the same reference, and fails on a missing booking, a wrong reference or no record', async () => {
  const dir = scratchProof();
  recordSurvival(dir, { reference: 'KC-ABCD2345', email: 'mei.tan@example.com' });
  const report = JSON.parse(readFileSync(join(dir, 'proof-report.json'), 'utf8'));
  assert.equal(report.survival.reference, 'KC-ABCD2345');
  const answer = (status, body) => async (url, init) => {
    answer.seen = { url, headers: init.headers };
    return { status, json: async () => body };
  };
  const ok = await checkSurvival({ report, baseUrl: 'http://127.0.0.1:8000', fetch: answer(200, { reference: 'KC-ABCD2345', status: 'confirmed' }) });
  assert.equal(ok.ok, true);
  assert.equal(answer.seen.url, 'http://127.0.0.1:8000/api/v1/bookings/KC-ABCD2345/');
  assert.equal(answer.seen.headers['X-Booking-Email'], 'mei.tan@example.com');
  assert.equal((await checkSurvival({ report, baseUrl: 'http://x', fetch: answer(404, {}) })).ok, false);
  assert.equal((await checkSurvival({ report, baseUrl: 'http://x', fetch: answer(200, { reference: 'KC-OTHER000' }) })).ok, false);
  assert.equal((await checkSurvival({ report: {}, baseUrl: 'http://x', fetch: answer(200, {}) })).ok, false, 'no booking was recorded before the restart');
  const down = await checkSurvival({ report, baseUrl: 'http://x', fetch: async () => { throw new Error('connection refused'); } });
  assert.equal(down.ok, false);
  assert.match(down.reason, /connection refused/);
});

test('T-PROOF-023: a step that did not run says "not run" with a reason and a measured step keeps its result', () => {
  assert.equal(resultOf('success'), 'passed');
  assert.equal(resultOf('failure'), 'failed');
  assert.equal(resultOf('cancelled'), 'failed');
  assert.equal(resultOf('skipped'), 'not run');
  assert.equal(resultOf(''), 'not run');
  const report = buildReport({ layout_shift: [{ page: '/', value: 0, measured: true }] }, { start: 'success', flows: 'failure', restart: 'skipped' });
  const by = Object.fromEntries(report.steps.map((s) => [s.key, s]));
  assert.equal(by.start.result, 'passed');
  assert.equal(by.flows.result, 'failed');
  assert.equal(by.restart.result, 'not run');
  assert.match(by.restart.reason, /skipped/);
  assert.equal(by.restart.evidence, undefined, 'a step that did not run claims no evidence');
  assert.equal(report.layout_shift[0].value, 0, 'measured entries stay as the run wrote them');
  assert.equal(report.lighthouse.status, 'not run');
  assert.ok(report.lighthouse.reason.length > 0);
});

test('T-PROOF-024: the schema needs a name, a result and the evidence file for every passed or failed step', () => {
  const dir = scratchProof(['screenshots/a.png', 'health.json', 'survival.json']);
  const good = buildReport({}, { start: 'success', flows: 'success', restart: 'success' });
  assert.deepEqual(validateReport(good, { dir }), []);
  const bad = structuredClone(good);
  delete bad.steps[0].name;
  assert.match(validateReport(bad, { dir }).join(' '), /name/);
  const odd = structuredClone(good);
  odd.steps[1].result = 'ok';
  assert.match(validateReport(odd, { dir }).join(' '), /result/);
  const none = structuredClone(good);
  delete none.steps[2].evidence;
  assert.match(validateReport(none, { dir }).join(' '), /evidence/);
  const gone = scratchProof(['health.json']);
  assert.match(validateReport(good, { dir: gone }).join(' '), /survival\.json/, 'the evidence file must exist');
  const missing = structuredClone(good);
  missing.steps.pop();
  assert.match(validateReport(missing, { dir }).join(' '), /restart/);
  const score = structuredClone(good);
  score.lighthouse = { status: 'not run', reason: 'x', scores: { performance: 1 } };
  assert.notDeepEqual(validateReport(score, { dir }), []);
  const unmeasured = structuredClone(good);
  unmeasured.layout_shift = [{ page: '/', value: 0.1 }];
  assert.match(validateReport(unmeasured, { dir }).join(' '), /measured/);
  assert.deepEqual(STEPS.map((s) => s.key), ['start', 'flows', 'restart']);
});

test('T-PROOF-025: the artifact holds no .env, no .local and no generated secret, and the workflow uploads only named paths', () => {
  assert.deepEqual(artifactProblems(['screenshots/a.png', 'proof-report.json', 'health.json']), []);
  assert.match(artifactProblems(['run.env']).join(' '), /run\.env/);
  assert.match(artifactProblems(['.local/run.env']).join(' '), /\.local/);
  assert.match(artifactProblems(['screenshots/.env']).join(' '), /\.env/);
  const upload = step(job('e2e'), 'Upload the proof').concat(workflow.slice(workflow.indexOf('actions/upload-artifact')));
  const paths = workflow.slice(workflow.indexOf('actions/upload-artifact'), workflow.indexOf('retention-days'));
  for (const path of ['proof-out/screenshots/', 'proof-out/proof-report.json', 'proof-out/health.json', 'proof-out/survival.json']) assert.ok(paths.includes(path), path);
  assert.doesNotMatch(paths, /\.local|\.env|\bpath: proof-out\/?\s*$/m);
  assert.match(upload, /steps\.guard\.outcome != 'failure'/);
  const guard = step(job('e2e'), 'Refuse to upload if a secret value is in the artifact folder');
  assert.match(guard, /grep -rqF/);
  assert.match(guard, /\*\.env/);
  assert.doesNotMatch(guard, /echo .*\$DJANGO_(SECRET_KEY|ADMIN_PASSWORD)/, 'the guard never prints a secret value');
});

test('T-PROOF-026: each step has a screenshot at 320, 768 and 1280 px in both themes, and a missing one is named', () => {
  assert.deepEqual(missingScreenshots(allScreenshots()), []);
  const without = allScreenshots().filter((f) => f !== 'screenshots/dark-768-details.png');
  assert.deepEqual(missingScreenshots(without), ['dark-768-details']);
  assert.ok(missingScreenshots([]).length >= SWEEP_NAMES.length * 6);
  for (const name of ['-', '-classes', 'details', 'review', 'confirmation', 'manage-with-a-booking', 'manage-cancel-dialog']) assert.ok(SWEEP_NAMES.includes(name), name);
  const e2e = readFileSync(join(ROOT, 'frontend/e2e/proof.e2e.ts'), 'utf8');
  assert.match(e2e, /`\$\{theme\}-\$\{width\}-\$\{name\.replace\(\/\[\^a-z0-9\]\+\/gi, '-'\)\}`/, 'the sweep names its screenshots the way SWEEP_NAMES expects');
});

test('T-PROOF-026: the finalize command writes a valid report next to the files and fails when a passed step has no evidence', () => {
  const dir = scratchProof([...allScreenshots(), 'health.json', 'survival.json']);
  writeFileSync(join(dir, 'proof-report.json'), JSON.stringify({ layout_shift: [{ page: '/', value: 0.01, measured: true }] }));
  const run = (d, ...args) => spawnSync('node', [join(ROOT, 'scripts/proof-report.mjs'), 'finalize', d, ...args], { encoding: 'utf8' });
  const ok = run(dir, '--step', 'start=success', '--step', 'flows=success', '--step', 'restart=success');
  assert.equal(ok.status, 0, ok.stderr);
  const written = JSON.parse(readFileSync(join(dir, 'proof-report.json'), 'utf8'));
  assert.equal(written.steps.length, 3);
  assert.equal(written.layout_shift[0].value, 0.01);
  const partial = scratchProof(['health.json']);
  const bad = run(partial, '--step', 'start=success', '--step', 'flows=success', '--step', 'restart=skipped');
  assert.notEqual(bad.status, 0, 'flows claims success with no screenshots');
  const skipped = scratchProof();
  const none = run(skipped, '--step', 'start=failure', '--step', 'flows=skipped', '--step', 'restart=skipped');
  assert.equal(none.status, 0, 'a failed run is still reported honestly');
  assert.equal(JSON.parse(readFileSync(join(skipped, 'proof-report.json'), 'utf8')).steps[0].result, 'failed');
});

test('T-PROOF-027: the proof job is separate, needs the test job, has contents write only and pushes a new branch name', () => {
  assert.match(workflow, /^permissions:\n  contents: read\n/m);
  const proof = job('commit-proof').join('\n');
  assert.match(proof, /^\s*needs: e2e$/m);
  assert.match(proof, /permissions:\n\s+contents: write\n/);
  assert.doesNotMatch(job('e2e').join('\n'), /contents: write/);
  assert.equal([...workflow.matchAll(/^\s+[\w-]+: write\b/gm)].length, 1, 'one write permission in the file');
  assert.match(proof, /git push origin "HEAD:refs\/heads\/proof-run-\$RUN_ID"/);
  assert.match(proof, /git switch -c "proof-run-\$RUN_ID"/);
  assert.match(proof, /docs\/proof/);
  assert.ok(job('commit-proof').filter((l) => /^      - /.test(l)).length >= 3, 'checkout, download, copy and push');
});

test('T-PROOF-028: the proof job runs only when commit_proof is true and the test job succeeded', () => {
  const proof = job('commit-proof').join('\n');
  assert.match(proof, /if: \$\{\{ inputs\.commit_proof && needs\.e2e\.result == 'success' \}\}/);
  assert.match(workflow, /commit_proof:[\s\S]*type: boolean[\s\S]*default: false/);
  assert.doesNotMatch(proof, /always\(\)|failure\(\)|cancelled\(\)/, 'the condition has no status function that would run it after a failure');
});

test('T-PROOF-029: no command forces a push or pushes to main', () => {
  const commands = lines.filter((l) => !/^\s*#/.test(l)).join('\n');
  assert.doesNotMatch(commands, /--force|git push[^\n]*(\s-f\b|\s\+)/);
  const pushes = commands.split('\n').filter((l) => /git push/.test(l));
  assert.equal(pushes.length, 1);
  assert.doesNotMatch(pushes[0], /\b(main|master)\b|HEAD\s*$/);
  assert.match(pushes[0], /proof-run-/);
  assert.doesNotMatch(commands, /git (checkout|switch)[^\n]*\b(main|master)\b/);
});

test('T-PROOF-030: run-local.sh runs for real in the workflow and the printed address is asked for its health answer', () => {
  const health = step(job('e2e'), 'Check that the printed address answers');
  assert.match(health, /id: health/);
  assert.match(health, /curl -fsS "\$BASE_URL\/api\/v1\/health\/" -o "\$PROOF_DIR\/health\.json"/);
  assert.match(workflow, /BASE_URL: http:\/\/127\.0\.0\.1:8000/);
  const script = readFileSync(join(ROOT, 'scripts/run-local.sh'), 'utf8');
  assert.match(script, /Running at http:\/\/\$HOST:\$PORT\//);
  assert.match(script, /HOST="127\.0\.0\.1"/);
  assert.match(script, /PORT="\$\{PORT:-8000\}"/);
  const names = stepNames(job('e2e'));
  assert.ok(names.indexOf('Check that the printed address answers') > names.indexOf('Start the real server (tests scripts/run-local.sh)'));
  assert.ok(names.indexOf('Check that the printed address answers') < names.indexOf('Install Playwright browsers'));
});

test('T-PROOF-031: the workflow runs down and reset for real and checks that the server is stopped and .local is gone', () => {
  const names = stepNames(job('e2e'));
  const at = names.indexOf('Run down and reset and check the result');
  assert.ok(at > names.indexOf('Refuse to upload if a secret value is in the artifact folder'), 'reset comes after the secret guard, which reads .local/run.env');
  const text = step(job('e2e'), 'Run down and reset and check the result');
  assert.match(text, /if: always\(\)/);
  assert.match(text, /scripts\/run-local\.sh down/);
  assert.match(text, /printf 'y\\n' \| scripts\/run-local\.sh reset/);
  assert.match(text, /! curl -fsS --max-time 5 "\$BASE_URL\/api\/v1\/health\/"/);
  assert.match(text, /test ! -e \.local/);
  assert.match(text, /test ! -e backend\/\.local/);
});

test('T-PROOF-031: down and reset act on a scratch copy of the script: the server is stopped and .local is removed', () => {
  const root = mkdtempSync(join(tmpdir(), 'run-local-'));
  mkdirSync(join(root, 'scripts'));
  mkdirSync(join(root, 'backend', '.local'), { recursive: true });
  mkdirSync(join(root, '.local'), { recursive: true });
  cpSync(join(ROOT, 'scripts/run-local.sh'), join(root, 'scripts/run-local.sh'));
  writeFileSync(join(root, 'backend', '.local', 'db.sqlite3'), '');
  const sleeper = spawnSync('bash', ['-c', 'sleep 30 >/dev/null 2>&1 & echo $!'], { encoding: 'utf8' });
  const pid = Number(sleeper.stdout.trim());
  writeFileSync(join(root, '.local', 'django.pid'), `${pid}\n`);
  const sh = (arg, input = '') => spawnSync('bash', [join(root, 'scripts/run-local.sh'), arg], { input, encoding: 'utf8' });
  const down = sh('down');
  assert.equal(down.status, 0);
  assert.match(down.stdout, /stopped server/);
  assert.throws(() => process.kill(pid, 0), 'the process is gone');
  const reset = sh('reset', 'y\n');
  assert.equal(reset.status, 0);
  assert.ok(!existsSync(join(root, '.local')) && !existsSync(join(root, 'backend', '.local')));
});
