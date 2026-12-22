import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scanText, scanFiles, isSkipped } from './secret-scan.mjs';

// Fake secrets are assembled at run time so this file does not match its own rules.
const fakes = {
  'aws-access-key-id': 'AK' + 'IA' + 'ABCDEFGHIJKLMNOP',
  'github-token': 'gh' + 'p_' + 'a'.repeat(36),
  'private-key-block': '-----BEGIN ' + 'RSA PRIVATE KEY-----',
  'slack-token': 'xo' + 'xb-' + '1234567890-abcdef',
  'stripe-live-key': 'sk' + '_live_' + 'a1b2c3d4e5f6g7h8',
  'django-secret-key-literal': 'SECRET_KEY = "' + 'x'.repeat(30) + '"',
  'password-literal': 'password = "' + 'hunter2hunter2' + '"',
};

for (const [rule, text] of Object.entries(fakes)) {
  test(`T-CI-016: finds ${rule}`, () => {
    assert.ok(scanText(`a\n${text}\n`).some((h) => h.rule === rule && h.line === 2));
  });
}
test('T-CI-017: does not match ordinary text or env lookups', () => {
  const ok = ['SECRET_KEY = os.environ["DJANGO_SECRET_KEY"]', 'password = "${PASSWORD}"', 'The token is read from the environment.'].join('\n');
  assert.deepEqual(scanText(ok), []);
});
test('T-CI-016: prints file and line and never the secret', () => {
  const secret = fakes['github-token'];
  const out = scanFiles(['a.txt'], () => Buffer.from(`x\n${secret}\n`));
  assert.deepEqual(out, ['a.txt:2 rule github-token']);
  assert.ok(!out.join('').includes(secret));
});
test('T-CI-017: skips .local and binary files', () => {
  const buf = Buffer.from(fakes['github-token']);
  assert.deepEqual(scanFiles(['.local/run.env', 'backend/.local/x'], () => buf), []);
  assert.deepEqual(scanFiles(['a.png'], () => Buffer.concat([Buffer.from([0]), buf])), []);
  assert.ok(isSkipped('.local/run.env'));
  assert.ok(!isSkipped('src/local.ts'));
});
