// NF-SEC-18, T-SEC-051 (features/security.feature): the hostile corpus through every text sink of frontend/e2e/text-sinks.json,
// in a real browser against the real server with the enforced CSP. Runs only in GitHub Actions through playwright.config.ts
// (frontend/package.json script e2e, wired into e2e.yml in batch 8.3); it has not run yet. The logic it uses is tested in Node by
// scripts/e2e-sinks.test.mjs. The reach actions live in sink-reach.ts, shared with proof.e2e.ts.
// This is the one full corpus run: it writes the result of every sink and entry into proof-report.json (`corpus`), and T-PROOF-009 of
// proof.e2e.ts asserts from that record. The project "sinks" of playwright.config.ts therefore runs before the project "proof".
import { expect, test } from '@playwright/test';
import { join } from 'node:path';
import { recordCorpus, recordRequests, sharedBudget, takeCounts, watchRequests } from './proof-lib.mjs';
import { loadCorpus, loadRegistry, runCorpusThroughSinks } from './sinks.mjs';
import { LIMITS, reach, recordFreeSeats, setReserve, type Entry } from './sink-reach';

const PROOF_DIR = process.env['PROOF_DIR'] ?? join(process.cwd(), 'test-results', 'proof');
const budget = sharedBudget(LIMITS, PROOF_DIR); // writes its window to PROOF_DIR/rate-window.json: proof.e2e.ts runs in another worker (another project) and reads it
setReserve((scope, n) => budget.reserve(scope, n));

test.afterEach(async ({}, testInfo) => recordRequests(PROOF_DIR, testInfo.title.split(':')[0], takeCounts(), testInfo.duration));

test('T-SEC-051: the corpus runs through every sink of the registry', async ({ page }) => {
  test.setTimeout(40 * 60 * 1000);
  watchRequests(page);
  // The first thing of the suite: the free seats of every class before any booking, recorded as `seats.before` of proof-report.json (K-8.11.1).
  await recordFreeSeats(page, PROOF_DIR, 'before');
  let run: Awaited<ReturnType<typeof runCorpusThroughSinks>> | null = null;
  try {
    // One line when a pass starts and one when it ends, so the log of the run shows where the time goes (K-8.8.3).
    run = await runCorpusThroughSinks(page, { registry: loadRegistry(), corpus: loadCorpus() as Entry[], reach, log: (line) => console.log(`T-SEC-051 ${line}`) });
  } finally {
    if (run) recordCorpus(PROOF_DIR, run.results, run.modes);
  }
  expect(run.runs).toBeGreaterThan(0);
  expect(run.failures).toEqual([]);
});
