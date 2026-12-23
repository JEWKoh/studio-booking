// NF-SEC-18, T-SEC-051 (features/security.feature): the hostile corpus through every text sink of frontend/e2e/text-sinks.json,
// in a real browser against the real server with the enforced CSP. Runs only in GitHub Actions through playwright.config.ts
// (frontend/package.json script e2e, wired into e2e.yml in batch 8.3); it has not run yet. The logic it uses is tested in Node by
// scripts/e2e-sinks.test.mjs. The reach actions live in sink-reach.ts, shared with proof.e2e.ts.
import { expect, test } from '@playwright/test';
import { loadCorpus, loadRegistry, runCorpusThroughSinks } from './sinks.mjs';
import { reach, type Entry } from './sink-reach';

test('T-SEC-051: the corpus runs through every sink of the registry', async ({ page }) => {
  test.setTimeout(40 * 60 * 1000);
  const { failures, runs } = await runCorpusThroughSinks(page, { registry: loadRegistry(), corpus: loadCorpus() as Entry[], reach });
  expect(runs).toBeGreaterThan(0);
  expect(failures).toEqual([]);
});
