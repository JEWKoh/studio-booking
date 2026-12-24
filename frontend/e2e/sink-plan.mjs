// K-8.8.3, NF-SEC-18: the time table of T-SEC-051 and of the e2e job (docs/SECURITY.md section 10). Plain ES module without
// dependencies besides sinks.mjs, so scripts/e2e-sinks.test.mjs computes the same table the document shows.
// The suite waits instead of meeting a limit (D-28), so the time of a piece of the run is its calls of each throttle scope
// divided by the limit of the scope per minute (SPEC.md 5.4); the scope with the most minutes sets the time of the piece, because
// the scopes run in parallel. Counting catalog_read alone is wrong: discount_apply, booking_create and booking_lookup allow 10 per minute.
import { entriesFor, isLimited, valuesFor } from './sinks.mjs';
import { IDLE_MS } from './proof-lib.mjs';

export { LIMITED_SCOPES, isLimited, sampleFor } from './sinks.mjs';

/** Minutes of one piece of the run: the largest calls/limit over every scope it calls. */
export function minutesOf(calls, limits) {
  let minutes = 0;
  let worst = null;
  for (const [scope, n] of Object.entries(calls)) {
    const limit = limits[scope];
    if (!(limit > 0)) throw new Error(`no limit per minute for the scope ${scope}`);
    if (n / limit > minutes) [minutes, worst] = [n / limit, scope];
  }
  return { minutes, worst };
}

const add = (into, calls, times = 1) => {
  for (const [scope, n] of Object.entries(calls)) into[scope] = (into[scope] ?? 0) + n * times;
  return into;
};

/** The cost object of text-sinks.json as calls per scope: `pageLoads` page loads cost `pageReads` catalog reads each. */
function callsOf(cost, pageReads) {
  const { pageLoads = 0, ...scopes } = cost ?? {};
  return add({ ...scopes }, { catalog_read: pageLoads * pageReads });
}

/** The reads of the free seats at the start (T-SEC-051, `seats.before`) and at the end (proof.e2e.ts, `seats.after`) of the run: 1 sessions page of 100 each. */
export const SEAT_COUNT = { catalog_read: 1 };

/**
 * One row for each pass of the run: { id, members, entries, total, mode, calls, minutes, worst }. A pass is a sink that takes its own
 * pass; the sinks that share it (sharesPassWith) are in `members` of its row. A sink with reusesBookingsOf makes no calls. Calls =
 * setup once + perEntry for every entry run. `total` is the sum of the minutes (the passes share one rate window, so they add up).
 */
export function sinkPlan(registry, corpus, limits, { pageReads }) {
  const rows = registry
    .filter((s) => s.sharesPassWith === undefined)
    .map((sink) => {
      const entries = entriesFor(sink, corpus, registry).length;
      const total = valuesFor(sink, corpus).length;
      const calls = add(callsOf(sink.setup, pageReads), callsOf(sink.perEntry, pageReads), entries);
      for (const scope of Object.keys(calls)) if (calls[scope] === 0) delete calls[scope];
      return {
        id: sink.id,
        members: registry.filter((s) => s.sharesPassWith === sink.id).map((s) => s.id),
        entries,
        total,
        mode: isLimited(sink, registry) ? `sampled (${entries} of ${total})` : 'full',
        calls,
        ...minutesOf(calls, limits),
      };
    });
  // The count of the free seats before the first booking is one more read at the start of T-SEC-051; it is a line of the table, not a pass.
  const seatCount = { calls: { ...SEAT_COUNT }, ...minutesOf(SEAT_COUNT, limits) };
  return { rows, seatCount, total: rows.reduce((sum, row) => sum + row.minutes, 0) + seatCount.minutes };
}

const CALLS = (calls) => (Object.keys(calls).length === 0 ? 'none' : Object.entries(calls).map(([scope, n]) => `${scope} ${n}`).join(', '));
const sinkName = (row) => (row.members.length > 0 ? `${row.id} (with ${row.members.join(', ')})` : row.id);

/** The markdown table of docs/SECURITY.md for a plan: sink, entries run, calls per scope, minutes, and the total. */
export function formatPlanTable(plan) {
  return [
    '| Sink | Entries run | Calls per scope | Minutes |',
    '|---|---|---|---|',
    ...plan.rows.map((r) => `| ${sinkName(r)} | ${r.entries} (${r.mode}) | ${CALLS(r.calls)} | ${r.minutes.toFixed(2)} |`),
    `| Free seats before the run (first read of T-SEC-051) | | ${CALLS(plan.seatCount.calls)} | ${plan.seatCount.minutes.toFixed(2)} |`,
    `| Total of T-SEC-051 | | | ${plan.total.toFixed(2)} |`,
  ].join('\n');
}

/**
 * The calls of proof.e2e.ts (T-PROOF-001 to T-PROOF-020, T-PERF-003, T-PERF-004), counted from the reserve() calls of that file and of the
 * reach actions it runs, with PAGE_READS = `pageReads`. One page load of visit(), lookUp() and firstFrame() reserves `pageReads`
 * catalog reads, book() reserves 1 + pageReads catalog reads and 1 booking_create, lookUp() reserves pageReads catalog reads and
 * 1 booking_lookup, openSession() 1 catalog read, walkByKeyboard() 24 catalog reads (and its own openSession read), 1 booking_create,
 * 1 booking_lookup, 2 booking_change, and the read of the free seats after the run (K-8.11.1).
 * Returns { parts: [{ what, calls }], calls, ...minutes }.
 */
export function proofPlan(corpus, limits, { pageReads }) {
  const visit = { catalog_read: pageReads };
  // book() reserves 1 quote for the review page that Review booking opens (K-8.10.1); visit() reserves one for a time or review page.
  const book = { catalog_read: 1 + pageReads, quote: 1, booking_create: 1 };
  const lookUp = { catalog_read: pageReads, booking_lookup: 1 };
  // A sweep: 15 visits (3 of them load a page with a quote: the time page twice, the review page), openSession and the held list read of the loading state.
  const sweep = add(add(add(add({}, visit, 15), { catalog_read: 2, quote: 3 }), book), lookUp);
  const walk = { catalog_read: 24, quote: 2, booking_create: 1, booking_lookup: 1, booking_change: 2 };
  const names = corpus.filter((e) => e.expect.name === 'stored_as_text');
  const ics = names.filter((e) => ['ics-injection', 'crlf', 'script-tag'].includes(e.category)).length;
  const admin = names.filter((e) => ['script-tag', 'svg'].includes(e.category)).slice(0, 2).length;
  // Each part: [what, how many times, calls of one time].
  const parts = [
    ['T-PROOF-003 and T-PROOF-004: 6 sweeps (3 widths, 2 themes), each 15 visits (10 pages, 2 states, details, draft, review), openSession, book, lookUp', 6, sweep],
    ['T-PROOF-001, T-PROOF-002, T-PROOF-006: walkByKeyboard', 3, walk],
    ['openSession of each walkByKeyboard: one sessions read of all classes for the seat (K-8.11.1)', 3, { catalog_read: 1 }],
    ['The free seats after the run (afterAll): one sessions read of all classes (K-8.11.1)', 1, SEAT_COUNT],
    ['T-PROOF-007: 3 viewports, 8 pages', 24, visit],
    ['The time page asks for a quote each time it loads: T-PROOF-007 (3), 008, 012, 013, 014 and T-PERF-003 (1 each)', 1, { quote: 8 }],
    ['T-PROOF-019: the second attempt of the helper reaches the server with one list read', 1, { catalog_read: 1 }],
    ['T-PROOF-008: 8 pages', 8, visit],
    ['T-PROOF-012: 5 pages', 5, visit],
    ['T-PROOF-013 and T-PROOF-014: short flow, 4 pages and 1 look-up (no page-load reserve for it)', 2, add(add({}, visit, 4), { booking_lookup: 1 })],
    ['T-PROOF-016 and T-PROOF-017: first frame', 2, visit],
    ['T-PERF-003 and T-PERF-004: 5 + 1 pages', 6, visit],
    [`T-PROOF-010: calendar file, ${ics} name entries of 3 categories, one book each`, ics, book],
    [`T-PROOF-011: admin list, ${admin} entries, one book each`, admin, book],
  ].map(([what, times, calls]) => ({ what, times, calls: add({}, calls, times) }));
  const calls = parts.reduce((sum, part) => add(sum, part.calls), {});
  return { parts, calls, ...minutesOf(calls, limits) };
}

/** Minutes of the e2e job by the table: set-up and restart (assumed, D-76), T-SEC-051, the one wait of idle() (at most 61 s), proof.e2e.ts. */
export function jobPlan(sinks, proof, setupMinutes, idleMinutes = IDLE_MS / 60_000) {
  return { setup: setupMinutes, sinks: sinks.total, idle: idleMinutes, proof: proof.minutes, total: setupMinutes + sinks.total + idleMinutes + proof.minutes };
}

/** The markdown table of docs/SECURITY.md for the job: set-up, T-SEC-051, proof.e2e.ts (calls per scope and minutes) and the total. */
export function formatJobTable(job, proof) {
  return [
    '| Part of the e2e job | Calls per scope | Minutes |',
    '|---|---|---|',
    `| Set-up and restart (assumed) | | ${job.setup.toFixed(2)} |`,
    `| T-SEC-051 (table above) | | ${job.sinks.toFixed(2)} |`,
    `| Wait for an empty rate window before T-PROOF-001 (at most 61 s, once) | | ${job.idle.toFixed(2)} |`,
    `| proof.e2e.ts | ${CALLS(proof.calls)} | ${job.proof.toFixed(2)} |`,
    `| Total of the e2e job | | ${job.total.toFixed(2)} |`,
  ].join('\n');
}

// ---------------------------------------------------------------------------------------------------------------------
// K-8.11.1: the seat budget. Every booking of the suite takes one seat (participants = 1), so the number of POST /api/v1/bookings/
// (scope booking_create) of the whole job is the number of seats it uses. The seed gives a fixed number of seats, and a run that uses
// most of them fails late, in a test that has nothing to do with booking (T-PROOF-003 after PR #15).

/** The most of the free seats of the seed the whole job may book (SPEC.md / D-82: 60 percent). */
export const SEAT_SHARE = 0.6;

/** The bookings of the whole job by the plans: the booking_create calls of T-SEC-051 (by sink) and of proof.e2e.ts. An upper bound: a refused value books nothing. */
export function bookingCount(sinks, proof) {
  const bySink = sinks.rows.filter((r) => (r.calls.booking_create ?? 0) > 0).map((r) => ({ id: r.id, bookings: r.calls.booking_create }));
  const fromSinks = bySink.reduce((sum, r) => sum + r.bookings, 0);
  const fromProof = proof.calls.booking_create ?? 0;
  return { bySink, sinks: fromSinks, proof: fromProof, total: fromSinks + fromProof };
}

/**
 * The free seats the seed (seed.py) gives to the e2e run, which seeds with the anchor of today. `classes` are { slug, seats_per_session }
 * (contracts/seed.json), `days` the window (14), `closedWeekday` the weekday of the closed day (Python weekday(): Monday is 0) and
 * `seeded` the participants the seed books (4 + 2 + 4 + 1, all in the wheel class).
 * worst: the anchor weekday with the fewest open days, and no session of the anchor day left (the run began after the last one: the GitHub run of
 * PR #14 seeded at 22:00 studio time). best: the most open days with all sessions of the anchor day still ahead.
 */
export function seedSeats({ classes, wheel, days, closedWeekday, seeded }) {
  const capacity = classes.reduce((sum, c) => sum + c.seats_per_session, 0);
  const wheelCapacity = classes.filter((c) => c.slug === wheel).reduce((sum, c) => sum + c.seats_per_session, 0);
  const openDays = (anchorWeekday, from) => {
    let n = 0;
    for (let offset = from; offset < days; offset++) if ((anchorWeekday + offset) % 7 !== closedWeekday) n++;
    return n;
  };
  const figures = (n) => ({ days: n, sessions: n * classes.length, free: n * capacity - seeded, free_wheel: n * wheelCapacity - seeded, free_other: n * (capacity - wheelCapacity) });
  const weekdays = [0, 1, 2, 3, 4, 5, 6];
  return {
    worst: figures(Math.min(...weekdays.map((a) => openDays(a, 1)))),
    best: figures(Math.max(...weekdays.map((a) => openDays(a, 0)))),
  };
}

/**
 * The check: the bookings of the job against the free seats of the seed (worst case), and against the free seats of the classes other
 * than the wheel class, which the helpers take first. `ok` is false when the bookings are more than `share` of either.
 */
export function seatBudget({ bookings, seats, share = SEAT_SHARE }) {
  const over = (free) => bookings > share * free;
  return {
    bookings,
    free: seats.worst.free,
    free_other: seats.worst.free_other,
    share,
    percent: (100 * bookings) / seats.worst.free,
    percent_other: (100 * bookings) / seats.worst.free_other,
    ok: !over(seats.worst.free) && !over(seats.worst.free_other),
  };
}

/** The sentence of docs/SECURITY.md section 10.1 for the booking count and the seats of the seed. */
export function formatSeatBudget(count, seats, budget) {
  const by = count.bySink.map((r) => `${r.id} ${r.bookings}`).join(', ');
  return `Seats: the job makes at most ${budget.bookings} bookings of one participant each (T-SEC-051 ${count.sinks}: ${by}; proof.e2e.ts ${count.proof}). The seed gives, with the anchor of today and no session of today left, ${seats.worst.free} free seats in ${seats.worst.sessions} sessions (${seats.worst.free_wheel} in the wheel class, ${seats.worst.free_other} in the others), and ${seats.best.free} with the whole of today ahead. The bookings are ${budget.percent.toFixed(1)} percent of ${budget.free} (${budget.percent_other.toFixed(1)} percent of the ${budget.free_other} seats of the other classes, which the helpers take first); \`scripts/e2e-seats.test.mjs\` fails above ${Math.round(budget.share * 100)} percent.`;
}
