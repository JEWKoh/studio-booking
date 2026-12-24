// NF-SEC-18, F-PROOF-05: the reach actions of the text sinks of frontend/e2e/text-sinks.json (enter the value at the sink or open
// the place that shows it), shared by text-sinks.e2e.ts (T-SEC-051) and proof.e2e.ts (T-PROOF-009 to T-PROOF-011). Runs only in
// GitHub Actions. Throttle-safe by design (SPEC.md 5.4, D-28): every 429 is answered by waiting the seconds of Retry-After
// (waitForRetryAfter in proof-lib.mjs), never by a bypass.
import type { APIRequestContext, Page } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseSpecRates } from '../../scripts/check-no-bypass.mjs';
import { countSeats, findSeat, noteLimited, noteRequest, recordSeats, studioDayOf, waitForRetryAfter as retryAfter, waitShown } from './proof-lib.mjs';
import { loadRegistry } from './sinks.mjs';

export type Entry = { id: string; category: string; value: string; expect: Record<string, unknown> };
/**
 * How a value reaches a sink. `enter` puts one value in (for a sink that takes a page per value it also navigates). `open` goes to the
 * page once, for a sink with pages "one" in text-sinks.json: every value is then entered in turn on that page.
 */
export type Reach = { open?: (page: Page) => Promise<void>; enter: (page: Page, value: string, entry: Entry) => Promise<void> };

const PLAIN = { name: 'Mei Tan', email: 'mei.tan@example.com' };

const waitForRetryAfter = (page: Page, step: () => Promise<void>) => retryAfter(page, step);

/** The limits of SPEC.md 5.4 in calls per minute, by scope. */
export const LIMITS: Record<string, number> = Object.fromEntries(
  Object.entries(parseSpecRates(readFileSync(join(process.cwd(), '..', 'SPEC.md'), 'utf8'))).map(([scope, rate]) => [scope, Number(String(rate).split('/')[0])]),
);

// The sliding-window budget of the suite (Budget in proof-lib.mjs). proof.e2e.ts hands its budget over with setReserve, so that
// the reach actions count against the same limits (SPEC.md 5.4). text-sinks.e2e.ts hands over the same shared budget (sharedBudget in
// proof-lib.mjs), so both files draw from one window; a 429 is still answered by Retry-After alone (D-28).
type Reserve = (scope: string, n: number) => Promise<void>;
let reserveFrom: Reserve = async () => {};
export function setReserve(reserve: Reserve): void {
  reserveFrom = reserve;
}
const reserve = (scope: string, n = 1) => reserveFrom(scope, n);
/**
 * Catalog reads reserved for one page load. Measured on the real server in a real browser, fresh context, network idle:
 * /classes 1 GET (list); /classes/<slug> 1 GET; /book/time?class=<slug> 2 GET (classes page_size=50, sessions page_size=1)
 * plus 1 POST /api/v1/quotes/ (quote scope, not catalog_read); /book/details 1 GET (sessions page_size=100); /, /about and
 * /manage 0. The most one page load reads is 2, plus 1 as margin = 3. The quote reserves below stay as they are.
 */
export const PAGE_READS = 3;

/** A seat for one booking: the session, the slug of its class and its studio day (the day to choose in the calendar of the time page, Part 10), read together from the API (K-8.11.1). */
export type Seat = { session: number; slug: string; day: string };
type SessionsPage = { results: { id: number; seats_left: number; sold_out: boolean; starts_at: string; class: { slug: string } }[]; next: string | null };

/** One page of GET /api/v1/sessions/ (every class). It is reserved and counted by hand: page.request raises no page event. */
async function readSessions(request: APIRequestContext, url: string): Promise<SessionsPage> {
  await reserve('catalog_read');
  noteRequest('catalog_read'); // page.request does not raise the page 'request' event, so it is counted here
  const response = await request.get(url);
  if (response.status() === 429) {
    noteLimited(); // page.request raises no page event either, so the 429 is counted by hand
    throw new Error(`the sessions read of openSession was answered 429 (Retry-After ${response.headers()['retry-after'] ?? 'not sent'})`);
  }
  return (await response.json()) as SessionsPage;
}

/**
 * The seat every helper that books takes: the earliest session with a free seat that is not sold out, read from ALL classes
 * (GET /api/v1/sessions/?page_size=100, the `next` link followed), from a class other than the wheel class when there is one, so that
 * the wheel class keeps its seats for the flows that need its seed state (sold-out and nearly-full sessions, D-78). The first two sessions
 * of the wheel class are never taken. A page is opened with this class slug and this session, not with a fixed class.
 */
export async function openSession(page: Page): Promise<Seat> {
  // The day comes from the same pages of sessions that findSeat reads, so there is no extra request (PAGE_READS and the shared budget stay as they are).
  const starts = new Map<number, string>();
  const seat = (await findSeat(async (url: string) => {
    const body = await readSessions(page.request, url);
    for (const s of body.results) starts.set(s.id, s.starts_at);
    return body;
  })) as { session: number; slug: string } | null;
  if (!seat) throw new Error('no session with a free seat in any class');
  return { ...seat, day: studioDayOf(starts.get(seat.session) as string) };
}

/**
 * Reads the free seats of every upcoming session and records them as `seats.before` or `seats.after` of proof-report.json, so that the
 * next report shows the real figure (K-8.11.1). It reads the same API as openSession (1 catalog read per page of 100 sessions). A failed
 * read is logged and does not fail the run: this is an observation, not a check.
 */
export async function recordFreeSeats(page: Page, dir: string, which: 'before' | 'after'): Promise<void> {
  try {
    const seats = await countSeats((url: string) => readSessions(page.request, url));
    recordSeats(dir, which, seats);
    console.log(`free seats ${which} the run: ${seats.free} in ${seats.sessions} sessions (wheel class ${seats.free_wheel}, other classes ${seats.free_other})`);
  } catch (error) {
    console.log(`free seats ${which} the run could not be read: ${error instanceof Error ? error.message : String(error)}`);
  }
}

/** The query of a booking page for this seat. */
export const choice = (seat: Seat) => `class=${seat.slug}&session=${seat.session}&participants=1`;

/** Books one seat through the pages with these details and stays on the confirmation page. Returns the reference. */
export async function book(page: Page, details: { name: string; email: string }): Promise<string> {
  const seat = await openSession(page);
  // The reserve that can wait longest comes first and the write comes last, so that the time recorded for the write is the time it is sent.
  // Review booking loads the review page (1 sessions read, 1 quote, K-8.10.1); Confirm booking sends the one POST.
  await reserve('catalog_read', PAGE_READS);
  await reserve('quote');
  await reserve('booking_create');
  await waitForRetryAfter(page, async () => {
    await waitShown(page, 'the confirmation page after Confirm booking', async () => {
      await page.goto(`/book/details?${choice(seat)}`);
      await page.fill('#details-name', details.name);
      await page.fill('#details-email', details.email);
      await page.getByRole('button', { name: 'Review booking' }).click();
      await page.getByRole('button', { name: 'Confirm booking' }).click();
      await page.waitForURL('**/book/confirmation');
    });
  });
  return waitShown(page, 'the reference on the confirmation page', async () => (await page.locator('.reference').first().innerText()).trim());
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
  // Find my booking sends 1 GET of the booking and then 1 sessions read (manage-page.ts show()). The catalog reserve comes first: it can wait,
  // and the look-up must be recorded when it is sent.
  await reserve('catalog_read', PAGE_READS);
  await reserve('booking_lookup');
  await waitForRetryAfter(page, async () => {
    await waitShown(page, 'the booking after Find my booking', async () => {
      await page.goto('/manage');
      await page.fill('#manage-reference', reference);
      await page.fill('#manage-email', email);
      await page.getByRole('button', { name: 'Find my booking' }).click();
      await page.locator('main .review-value').first().waitFor();
    });
  });
}

// What one load of a page really requests (read from the templates and the page classes, not estimated), so the reserves below match:
//   classes: 1 list read, plus 1 popular-classes read when the list is empty   (one more list read per changed search or filter)
//   time:    1 classes read + 1 sessions read + 1 quote
//   review:  1 sessions read + 1 quote (load() of review-page.ts)
//   details, manage, confirmation: nothing at load
// PAGE_READS (above) is the measured most one page load reads, plus 1 margin, for opening a page and for book() and lookUp().

/** Opens `route` once and waits for `ready`, inside the budget (catalog reads, and quotes when the page asks for one). */
const openRoute = (route: string, ready: string, quotes = 0, reveal?: (page: Page) => Promise<void>): ((page: Page) => Promise<void>) => async (page) => {
  await reserve('catalog_read', PAGE_READS);
  if (quotes > 0) await reserve('quote', quotes);
  await waitForRetryAfter(page, async () => {
    await waitShown(page, `${ready} on ${route.split('?')[0]}`, async () => {
      await page.goto(route);
      // A place that is not there as the page opens (text-sinks.json `reveal`) is shown first, then waited for.
      if (reveal) await reveal(page);
      await page.locator(ready).waitFor();
    });
  });
};

/** The open step recorded for a sink in text-sinks.json (`reveal`, by "click"): click the control with that role and name. */
const clickToOpen = (id: string): ((page: Page) => Promise<void>) => {
  const reveal = loadRegistry().find((s: { id: string }) => s.id === id)?.reveal as { by: string; role: 'button' | 'link' | 'tab'; name: string } | undefined;
  if (reveal?.by !== 'click') throw new Error(`text-sinks.json has no click reveal for ${id}`);
  return async (page) => {
    await page.getByRole(reveal.role, { name: reveal.name, exact: true }).click();
  };
};

/** A text field of a page that stays open: the page is opened once, every value is filled in turn. */
const fieldOnPage = (selector: string, open: (page: Page) => Promise<void>): Reach => ({
  open,
  enter: (page, value) => page.fill(selector, value),
});

/**
 * The discount code field of /book/time. It is inside @if (open()) of price-area.ts: the page is opened once, "Have a code?" is clicked
 * (clickToOpen), and each value is then filled and applied with the Apply button, so it reaches the server (POST discounts/apply, scope
 * discount_apply, one reserve per press) and the page (the error text). A hostile value is never a valid code, so the field stays
 * enabled for the next value. The step waits for the answer (or for the local "Enter a code." of an empty value) and for the error text.
 */
const codeField = (id: string, selector: string): Reach => ({
  open: async (page) => openRoute(`/book/time?${choice(await openSession(page))}`, selector, 1, clickToOpen(id))(page),
  enter: async (page, value) => {
    await reserve('discount_apply');
    await waitForRetryAfter(page, async () => {
      await page.fill(selector, value);
      const answered = page
        .waitForResponse((r) => r.request().method() === 'POST' && new URL(r.url()).pathname === '/api/v1/discounts/apply/', { timeout: 3000 })
        .catch(() => null);
      await page.getByRole('button', { name: 'Apply', exact: true }).click();
      await answered;
      await waitShown(page, 'the error text of the price code (#price-code-error) after Apply', () => page.locator('#price-code-error').waitFor());
    });
  },
});

/** A booking page of a session with a free seat (any class, K-8.11.1): the session is read once for the sink. */
const bookingPage = (path: string, selector: string, quotes = 0): Reach =>
  fieldOnPage(selector, async (page) => openRoute(`${path}?${choice(await openSession(page))}`, selector, quotes)(page));

/**
 * A filter of the classes page: the page is opened once, each value is filled and committed (Enter or Tab), and the step waits until
 * the list shows the result. A value that gives the same search as the one before sends no request, so the wait for the list answer
 * is allowed to end without one. Reserved per value: the list read and the popular-classes read an empty result makes.
 */
const filterOnPage = (selector: string, commit: 'Enter' | 'Tab'): Reach => ({
  open: openRoute('/classes', '#class-search'),
  enter: async (page, value) => {
    await reserve('catalog_read', 2);
    let attempt = 0;
    await waitForRetryAfter(page, async () => {
      attempt += 1;
      const listed = page.waitForResponse((r) => r.request().method() === 'GET' && new URL(r.url()).pathname === '/api/v1/classes/', { timeout: 3000 }).catch(() => null);
      const retry = page.locator('.state-box').getByRole('button', { name: 'Retry' });
      if (attempt > 1 && (await retry.count()) > 0) {
        // After a 429 the page shows its error state and the same URL state sends no new request: its own Retry button asks again.
        await retry.click();
      } else {
        await page.fill(selector, value);
        await page.press(selector, commit);
      }
      await listed;
      await waitShown(page, 'the finished class list after the filter', () => page.locator('[data-testid="results"][aria-busy="false"]').waitFor());
    });
  },
});

/** The review page reads the draft from localStorage at load, so it is loaded again for every value. */
const review = (field: 'name' | 'email'): Reach => {
  let seat: Seat | null = null;
  return {
    enter: async (page, value) => {
      const taken = (seat ??= await openSession(page));
      const draft = { version: 1, class: taken.slug, session: taken.session, participants: 1, ...PLAIN, [field]: value, key: randomUUID(), quote: null };
      if (page.url() === 'about:blank') await page.goto('/');
      await page.evaluate((text) => localStorage.setItem('kc.draft.v1', text), JSON.stringify(draft));
      await reserve('catalog_read', 2);
      await reserve('quote', 1);
      await waitForRetryAfter(page, async () => {
        await waitShown(page, 'the review page values', async () => {
          await page.goto(`/book/review?${choice(taken)}`);
          await page.locator('main .review-value').first().waitFor();
        });
      });
    },
  };
};

/** The search box of /classes feeds four sinks (class-search and the three that share its pass): one reach object, reserved once per pass. */
const classSearch = filterOnPage('#class-search', 'Enter');

export const reach: Record<string, Reach> = {
  'details-name': bookingPage('/book/details', '#details-name'),
  'details-email': bookingPage('/book/details', '#details-email'),
  'price-code': codeField('price-code', '#price-code'),
  'class-search': classSearch,
  'class-max-price': filterOnPage('#class-max-price', 'Tab'),
  'class-max-duration': filterOnPage('#class-max-duration', 'Tab'),
  'manage-reference': fieldOnPage('#manage-reference', openRoute('/manage', '#manage-reference')),
  'manage-email': fieldOnPage('#manage-email', openRoute('/manage', '#manage-email')),
  'review-name': review('name'),
  'review-email': review('email'),
  'confirmation-name': { enter: async (page, value) => void (await book(page, { ...PLAIN, name: value })) },
  'confirmation-email': { enter: async (page, value) => void (await book(page, { ...PLAIN, email: value })) },
  'manage-name': {
    enter: async (page, _value, entry) => {
      const { reference, email } = await bookingFor(page, entry, 'name');
      await lookUp(page, reference, email);
    },
  },
  'manage-email-shown': {
    enter: async (page, _value, entry) => {
      const { reference, email } = await bookingFor(page, entry, 'email');
      await lookUp(page, reference, email);
    },
  },
  'search-chip': classSearch,
  'search-chip-label': classSearch,
  'search-empty': classSearch,
  'ics-content': {
    enter: async (page, value) => {
      await book(page, { ...PLAIN, name: value });
      const download = page.waitForEvent('download');
      await page.getByRole('button', { name: 'Add to calendar' }).click();
      const ics = await waitShown(page, 'the .ics download after Add to calendar', async () => readFileSync(await (await download).path(), 'utf8'));
      // Visitor text appears only escaped inside DESCRIPTION: no line of the file starts with a property the value tried to add.
      const lines = ics.split('\r\n');
      const allowed = /^(BEGIN|END|VERSION|PRODID|CALSCALE|METHOD|UID|DTSTAMP|DTSTART|DTEND|SUMMARY|LOCATION|DESCRIPTION|STATUS| )/;
      const odd = lines.filter((l) => l !== '' && !allowed.test(l));
      if (odd.length > 0) throw new Error(`unexpected .ics lines: ${odd.join(' | ')}`);
    },
  },
  'admin-booking-list': {
    enter: async (page, _value, entry) => {
      const { reference } = await bookingFor(page, entry, 'name');
      await page.goto('/admin/login/?next=/admin/booking/booking/');
      if (await page.locator('#id_username').count()) {
        await page.fill('#id_username', 'staff');
        await page.fill('#id_password', process.env['DJANGO_ADMIN_PASSWORD'] ?? '');
        await page.click('input[type="submit"]');
      }
      await page.goto(`/admin/booking/booking/?q=${encodeURIComponent(reference)}`);
      await waitShown(page, 'the booking list of the admin (#result_list)', () => page.locator('#result_list').waitFor());
    },
  },
};
