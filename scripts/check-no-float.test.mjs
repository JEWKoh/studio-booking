import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { checkMoneyCode, scanMoneyText } from './check-no-float.mjs';

const rules = (text) => scanMoneyText(text).map((h) => h.rule);

test('T-PRICE-044: float(), a float literal and a float type in money code fail', () => {
  assert.ok(rules('total = float(price) * 2').includes('float-call'));
  assert.ok(rules('rate = 0.74').includes('float-literal'));
  assert.ok(rules('rate = .5').includes('float-literal'));
  assert.ok(rules('big = 1e3').includes('float-literal'));
  assert.ok(rules('amount = Decimal(0.1)').includes('float-literal'));
  assert.ok(rules('price = models.FloatField()').includes('float-type'));
  assert.ok(rules('def cost(price: float) -> int:\n    return 1').includes('float-type'));
  assert.ok(rules('def cost(price) -> float:\n    return 1').includes('float-type'));
});

test('T-PRICE-044: the file and the line are reported', () => {
  const dir = mkdtempSync(join(tmpdir(), 'float-'));
  const file = join(dir, 'pricing.py');
  writeFileSync(file, 'from decimal import Decimal\ntotal = float(price)\n');
  assert.deepEqual(checkMoneyCode(dir), [`${file}:2 rule float-call`]);
});

test('T-PRICE-045: code that uses only Decimal passes, and so do words, strings and comments', () => {
  const code = [
    'from decimal import Decimal, ROUND_HALF_UP',
    '"""Prices in SGD 85.00, see SPEC.md 5.6 and rate 0.7400."""',
    'RATE = Decimal("0.7400")  # not 0.74 as a float',
    "label = 'Float is never used: 1.5'",
    'total = (Decimal(price) * 2).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)',
    'floated = floor_value = 3',
    '',
  ].join('\n');
  assert.deepEqual(scanMoneyText(code), []);
  const dir = mkdtempSync(join(tmpdir(), 'float-'));
  writeFileSync(join(dir, 'pricing.py'), code);
  assert.deepEqual(checkMoneyCode(dir), []);
});

test('T-PRICE-045: migrations and a missing folder are handled', () => {
  const dir = mkdtempSync(join(tmpdir(), 'float-'));
  mkdirSync(join(dir, 'migrations'));
  writeFileSync(join(dir, 'migrations', '0001_initial.py'), 'x = 1.5\n');
  assert.deepEqual(checkMoneyCode(dir), []);
  assert.equal(checkMoneyCode(join(dir, 'nope')).length, 1);
});
