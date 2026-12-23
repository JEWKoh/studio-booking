// F-PROOF-01 to F-PROOF-08: the Playwright configuration of the end-to-end suites (frontend/e2e/*.e2e.ts). Runs only in GitHub Actions
// against the real server started by scripts/run-local.sh (batch 8.3, e2e.yml); it has not run yet. One worker and file order keep the
// suite inside the throttle limits of SPEC.md 5.4 (D-28). No retries: a retry would repeat requests and hide a flaky test.
import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  testMatch: '**/*.e2e.ts',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  forbidOnly: !!process.env['CI'],
  reporter: [['list']],
  outputDir: './test-results',
  use: {
    baseURL: process.env['BASE_URL'] ?? 'http://127.0.0.1:8000',
    ...devices['Desktop Chrome'],
    trace: 'off',
  },
});
