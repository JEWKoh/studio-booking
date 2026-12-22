import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { scanText } from './check-no-unsafe-html.mjs';
import { RULES, checkBackend } from './check-no-raw-sql.mjs';

const hits = (s) => scanText(s, RULES).map((h) => h.rule);

test('T-DB-003: raw, RawSQL, extra, RunSQL and formatted execute are refused', () => {
  assert.ok(hits('Booking.objects.raw("select 1")').includes('raw-call'));
  assert.ok(hits('qs.annotate(x=RawSQL("a", []))').includes('RawSQL'));
  assert.ok(hits('qs.extra(where=["a"])').includes('extra-call'));
  assert.ok(hits('migrations.RunSQL("x")').includes('RunSQL'));
  assert.ok(hits('cursor.execute(f"DELETE FROM a WHERE id={i}")').includes('execute-formatted'));
  assert.ok(hits('cursor.execute("DELETE FROM a WHERE id=%s" % i)').includes('execute-formatted'));
  assert.ok(hits('cursor.execute(query)').includes('execute-formatted'));
  assert.ok(hits('q = f"SELECT * FROM booking WHERE ref = {r}"').includes('sql-in-fstring'));
  assert.ok(hits('q = "SELECT a FROM b WHERE x = " + x').includes('sql-formatted'));
  assert.ok(hits('q = "SELECT a FROM b WHERE x = {}".format(x)').includes('sql-formatted'));
});
test('T-DB-004: ORM code and plain words pass', () => {
  const code = 'Booking.objects.filter(ref=ref).select_related("session")\nupdated = Discount.objects.filter(pk=1, used_count__lt=F("max")).update(used_count=F("used_count") + 1)\nraise ValueError("select a class from the list")\n';
  assert.deepEqual(hits(code), []);
});
test('T-DB-003: file and line are reported and an allowlist entry needs a ref', () => {
  const d = mkdtempSync(join(tmpdir(), 'sql-'));
  const f = join(d, 'a.py');
  writeFileSync(f, 'x = 1\nBooking.objects.raw("select 1")\n');
  assert.deepEqual(checkBackend(d), [`${f}:2 rule raw-call`]);
  assert.deepEqual(checkBackend(d, [{ file: f, rule: 'raw-call', ref: 'D-99' }]), []);
  assert.equal(checkBackend(d, [{ file: f, rule: 'raw-call' }]).length, 1);
});
