// F-PROOF-09 R1: after scripts/run-local.sh down and up, the booking that `npm run e2e` made (recorded as `survival` in
// proof-report.json) must be found again with the same reference. Writes survival.json next to the report as the evidence of the
// step, and exits 1 when the booking is not found. Plain ES module without dependencies, so its logic is tested in Node.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

/** { ok, reason, status } for the booking recorded in `report`. `fetch` is injected so the check runs in Node without a server. */
export async function checkSurvival({ report, baseUrl, fetch }) {
  const booking = report?.survival;
  if (!booking?.reference || !booking?.email) return { ok: false, reason: 'no booking was recorded before the restart' };
  let response;
  try {
    response = await fetch(`${baseUrl}/api/v1/bookings/${booking.reference}/`, { headers: { 'X-Booking-Email': booking.email, Accept: 'application/json' } });
  } catch (error) {
    return { ok: false, reason: `the server did not answer: ${error.message}` };
  }
  if (response.status !== 200) return { ok: false, reason: `the booking answered ${response.status}`, status: response.status };
  const body = await response.json();
  if (body.reference !== booking.reference) return { ok: false, reason: `found ${body.reference}, expected ${booking.reference}`, status: 200 };
  return { ok: true, reason: 'found with the same reference', status: 200 };
}

if (process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href) {
  const dir = process.env.PROOF_DIR ?? join(process.cwd(), 'test-results', 'proof');
  const report = JSON.parse(readFileSync(join(dir, 'proof-report.json'), 'utf8'));
  const result = await checkSurvival({ report, baseUrl: process.env.BASE_URL ?? 'http://127.0.0.1:8000', fetch });
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'survival.json'), `${JSON.stringify({ reference: report.survival?.reference ?? null, found: result.ok, status: result.status ?? null, reason: result.reason }, null, 2)}\n`);
  console.log(`after-restart: ${result.ok ? 'ok' : 'FAIL'} ${result.reason}`);
  process.exitCode = result.ok ? 0 : 1;
}
