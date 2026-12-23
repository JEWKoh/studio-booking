// NF-SEC-18, T-SEC-051 (features/security.feature): the hostile corpus through every text sink of frontend/e2e/text-sinks.json,
// in a real browser against the real server with the enforced CSP. Runs only in GitHub Actions (Part 8 wires it into the
// Playwright configuration and e2e.yml); it has not run yet. The logic it uses is tested in Node by scripts/e2e-sinks.test.mjs.
// Throttle-safe by design (SPEC.md 5.4, D-28): every 429 is answered by waiting the seconds of Retry-After, never by a bypass.
import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { loadCorpus, loadRegistry, runCorpusThroughSinks } from './sinks.mjs';

type Entry = { id: string; category: string; value: string; expect: Record<string, unknown> };
type Reach = (page: Page, value: string, entry: Entry) => Promise<void>;

const SLUG = 'wheel-throwing-basics';
const PLAIN = { name: 'Mei Tan', email: 'mei.tan@example.com' };
const DRAFT_KEY = '3f2b8c1e-5a47-4d9e-8b21-6c0d9a7e4f10';
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Runs `step`; when the page saw a 429 meanwhile, waits the seconds of its Retry-After and runs it again (waitForRetryAfter, D-28). */
async function waitForRetryAfter(page: Page, step: () => Promise<void>): Promise<void> {
  for (let attempt = 0; attempt < 5; attempt++) {
    let wait = 0;
    const seen = (r: { status(): number; headers(): Record<string, string> }) => {
      if (r.status() === 429) wait = Math.max(wait, Number(r.headers()['retry-after'] ?? '1'));
    };
    page.on('response', seen);
    await step();
    page.off('response', seen);
    if (wait === 0) return;
    await sleep((wait + 1) * 1000);
  }
  throw new Error('still limited after five waits');
}

/** A session of the class with a free seat, read from the API. */
async function openSession(page: Page): Promise<number> {
  const response = await page.request.get(`/api/v1/sessions/?class=${SLUG}&page_size=100`);
  const body = (await response.json()) as { results: { id: number; seats_left: number; sold_out: boolean }[] };
  const found = body.results.find((s) => s.seats_left >= 1 && !s.sold_out);
  if (!found) throw new Error('no session with a free seat');
  return found.id;
}

const choice = (session: number) => `class=${SLUG}&session=${session}&participants=1`;

/** Books one seat through the pages with these details and stays on the confirmation page. Returns the reference. */
async function book(page: Page, details: { name: string; email: string }): Promise<string> {
  const session = await openSession(page);
  await waitForRetryAfter(page, async () => {
    await page.goto(`/book/details?${choice(session)}`);
    await page.fill('#details-name', details.name);
    await page.fill('#details-email', details.email);
    await page.getByRole('button', { name: 'Review booking' }).click();
    await page.getByRole('button', { name: 'Confirm booking' }).click();
    await page.waitForURL('**/book/confirmation');
  });
  return (await page.locator('.reference').first().innerText()).trim();
}

const booked = new Map<string, { reference: string; email: string }>();

/** A booking for this entry in the column `field`, made once and reused by the manage and admin sinks. */
async function bookingFor(page: Page, entry: Entry, field: 'name' | 'email'): Promise<{ reference: string; email: string }> {
  const id = `${field} ${entry.id}`;
  if (!booked.has(id)) {
    const details = { ...PLAIN, [field]: entry.value };
    booked.set(id, { reference: await book(page, details), email: details.email });
  }
  return booked.get(id)!;
}

async function lookUp(page: Page, reference: string, email: string): Promise<void> {
  await waitForRetryAfter(page, async () => {
    await page.goto('/manage');
    await page.fill('#manage-reference', reference);
    await page.fill('#manage-email', email);
    await page.getByRole('button', { name: 'Find my booking' }).click();
    await page.locator('main .review-value').first().waitFor();
  });
}

const fillOn = (url: (session: number) => string, selector: string, then?: (page: Page) => Promise<void>): Reach => async (page, value) => {
  const session = await openSession(page);
  await waitForRetryAfter(page, async () => {
    await page.goto(url(session));
    await page.fill(selector, value);
    await then?.(page);
  });
};

const search: Reach = async (page, value) => {
  await waitForRetryAfter(page, async () => {
    await page.goto('/classes');
    await page.fill('#class-search', value);
    await page.press('#class-search', 'Enter');
    await page.waitForLoadState('networkidle');
  });
};

const review = (field: 'name' | 'email'): Reach => async (page, value) => {
  const session = await openSession(page);
  const draft = { version: 1, class: SLUG, session, participants: 1, ...PLAIN, [field]: value, key: DRAFT_KEY, quote: null };
  await page.goto('/');
  await page.evaluate((text) => localStorage.setItem('kc.draft.v1', text), JSON.stringify(draft));
  await waitForRetryAfter(page, async () => {
    await page.goto(`/book/review?${choice(session)}`);
    await page.locator('main .review-value').first().waitFor();
  });
};

const reach: Record<string, Reach> = {
  'details-name': fillOn((s) => `/book/details?${choice(s)}`, '#details-name'),
  'details-email': fillOn((s) => `/book/details?${choice(s)}`, '#details-email'),
  'price-code': fillOn((s) => `/book/time?${choice(s)}`, '#price-code'),
  'class-search': search,
  'class-max-price': fillOn(() => '/classes', '#class-max-price', (p) => p.press('#class-max-price', 'Tab')),
  'class-max-duration': fillOn(() => '/classes', '#class-max-duration', (p) => p.press('#class-max-duration', 'Tab')),
  'manage-reference': fillOn(() => '/manage', '#manage-reference'),
  'manage-email': fillOn(() => '/manage', '#manage-email'),
  'review-name': review('name'),
  'review-email': review('email'),
  'confirmation-name': async (page, value) => void (await book(page, { ...PLAIN, name: value })),
  'confirmation-email': async (page, value) => void (await book(page, { ...PLAIN, email: value })),
  'manage-name': async (page, _value, entry) => {
    const { reference, email } = await bookingFor(page, entry, 'name');
    await lookUp(page, reference, email);
  },
  'manage-email-shown': async (page, _value, entry) => {
    const { reference, email } = await bookingFor(page, entry, 'email');
    await lookUp(page, reference, email);
  },
  'search-chip': search,
  'search-chip-label': search,
  'search-empty': search,
  'ics-content': async (page, value) => {
    await book(page, { ...PLAIN, name: value });
    const download = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Add to calendar' }).click();
    const ics = readFileSync(await (await download).path(), 'utf8');
    // Visitor text appears only escaped inside DESCRIPTION: no line of the file starts with a property the value tried to add.
    const lines = ics.split('\r\n');
    const allowed = /^(BEGIN|END|VERSION|PRODID|CALSCALE|METHOD|UID|DTSTAMP|DTSTART|DTEND|SUMMARY|LOCATION|DESCRIPTION|STATUS| )/;
    const odd = lines.filter((l) => l !== '' && !allowed.test(l));
    if (odd.length > 0) throw new Error(`unexpected .ics lines: ${odd.join(' | ')}`);
  },
  'admin-booking-list': async (page, _value, entry) => {
    const { reference } = await bookingFor(page, entry, 'name');
    await page.goto('/admin/login/?next=/admin/booking/booking/');
    if (await page.locator('#id_username').count()) {
      await page.fill('#id_username', 'staff');
      await page.fill('#id_password', process.env['DJANGO_ADMIN_PASSWORD'] ?? '');
      await page.click('input[type="submit"]');
    }
    await page.goto(`/admin/booking/booking/?q=${encodeURIComponent(reference)}`);
    await page.locator('#result_list').waitFor();
  },
};

test('T-SEC-051: the corpus runs through every sink of the registry', async ({ page }) => {
  test.setTimeout(40 * 60 * 1000);
  const { failures, runs } = await runCorpusThroughSinks(page, { registry: loadRegistry(), corpus: loadCorpus() as Entry[], reach });
  expect(runs).toBeGreaterThan(0);
  expect(failures).toEqual([]);
});
