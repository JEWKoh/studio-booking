// F-PROOF-01 to F-PROOF-08: the Playwright configuration of the end-to-end suites (frontend/e2e/*.e2e.ts). Runs only in GitHub Actions
// against the real server started by scripts/run-local.sh (batch 8.3, e2e.yml); it has not run yet. One worker and file order keep the
// suite inside the throttle limits of SPEC.md 5.4 (D-28). No retries: a retry would repeat requests and hide a flaky test.
// Two projects, in this order and with no dependency between them (with one worker they run in config order, and a failure of the
// first must not skip the second): "sinks" is T-SEC-051, the one full corpus run, which writes its result per sink and entry into
// proof-report.json; "proof" holds the other tests, and T-PROOF-009 in it asserts from that record.
import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  forbidOnly: !!process.env['CI'],
  reporter: [['list']],
  outputDir: './test-results',
  projects: [
    { name: 'sinks', testMatch: 'text-sinks.e2e.ts' },
    { name: 'proof', testMatch: 'proof.e2e.ts' },
  ],
  use: {
    baseURL: process.env['BASE_URL'] ?? 'http://127.0.0.1:8000',
    ...devices['Desktop Chrome'],
    trace: 'off',
    // One stuck action or page load fails after 30 s with its own message, not after the 40 minute test timeout (K-8.8.3).
    actionTimeout: 30000,
    navigationTimeout: 30000,
  },
});
