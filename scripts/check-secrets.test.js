import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { scanLine, filenameProblem, pathAllowed, loadAllowlist, checkPaths } from './check-secrets.mjs';

const SCRIPT = resolve(dirname(fileURLToPath(import.meta.url)), 'check-secrets.mjs');

// Fake secrets are assembled at run time so this file never contains a secret-shaped string itself.
const A20 = 'a1b2c3d4e5'.repeat(4);
const CASES = {
  'postgres-url-with-password': 'DB=postgresql://app:' + 'Zx9' + 'Qw7Lm2@db.internal:5432/x',
  'secret-assignment': 'API_' + "KEY = '" + A20 + "'",
  'private-key-header': '-----BEGIN ' + 'RSA PRIVATE KEY-----',
  'aws-access-key-id': 'id ' + 'AKIA' + 'ABCDEFGHIJKLMNOP',
  'google-api-key': 'k ' + 'AIza' + 'SyA1b2C3d4E5f6G7h8I9j0K1l2M3n4O5p6Q',
  'neon-api-key': 'napi_' + 'a1b2c3d4e5'.repeat(4) + 'ab',
  'kaggle-token': 'KGAT_' + '0123456789abcdef'.repeat(2),
  'huggingface-token': 'hf_' + 'AbCdEfGhIj'.repeat(4),
  'resend-api-key': 're_' + 'AbCdEf12' + '_' + 'AbCdEfGhIjKlMnOpQr',
  'cloudflare-token': 'cfut_' + 'A1b2C3d4E5'.repeat(4) + 'wxyz',
};

for (const [name, line] of Object.entries(CASES)) {
  test(`detects ${name}`, () => assert.ok(scanLine(line).includes(name)));
}

test('placeholders, references and toy values are clean', () => {
  for (const line of [
    'DATABASE_URL=postgresql://user:password@db.invalid:5432/civic',
    'DATABASE_URL=postgres://user:<password>@host/db',
    'postgres://u:p@localhost:5432/civic',
    'export API_KEY=${SECRET_FROM_ENV}',
    'const token = process.env.SOME_VERY_LONG_TOKEN_NAME_1;',
    'RESEND_API_KEY=your-key-goes-here-1234567890',
    "API_KEY = 'example-key-aaaaaaaaaaaaaaaaaaaa1'",
    'short TOKEN = abc123',
    'const tokenizer = SomeLongClassName2(path);',
  ]) assert.deepEqual(scanLine(line), [], line);
});

test('allowlist substring skips a line', () => {
  assert.deepEqual(scanLine(CASES['secret-assignment'], ['API_']), []);
});

test('tracked env files and kaggle.json are flagged, examples are not', () => {
  assert.equal(filenameProblem('.env'), 'tracked-env-file');
  assert.equal(filenameProblem('sub/.env.local'), 'tracked-env-file');
  assert.equal(filenameProblem('.dev.vars'), 'tracked-env-file');
  assert.equal(filenameProblem('kaggle.json'), 'tracked-kaggle-json');
  assert.equal(filenameProblem('.dev.vars.example'), null);
  assert.equal(filenameProblem('README.md'), null);
});

test('allowlist file parsing and globs', () => {
  const allow = loadAllowlist('x', () => '# c\npath: docs/**/*.md\nline: FIXTURE_ONLY\nbad line\n');
  assert.deepEqual(allow, { globs: ['docs/**/*.md'], subs: ['FIXTURE_ONLY'] });
  assert.ok(pathAllowed('docs/a/b.md', allow.globs));
  assert.ok(!pathAllowed('src/b.md', allow.globs));
});

test('checkPaths reports file:line:name and never the secret', () => {
  const data = Buffer.from(`ok\n${CASES['secret-assignment']}\n`);
  const msgs = checkPaths(['a.txt'], () => data, { globs: [], subs: [] });
  assert.deepEqual(msgs, ['a.txt:2: secret-assignment']);
  assert.ok(!msgs.join('').includes(A20));
});

test('CLI exits 1 on a leaky file without printing the secret, 0 on a clean one', () => {
  const dir = mkdtempSync(join(tmpdir(), 'secrets-'));
  const leak = join(dir, 'leak.txt');
  const ok = join(dir, 'ok.txt');
  writeFileSync(leak, CASES['secret-assignment'] + '\n');
  writeFileSync(ok, 'nothing to see\n');
  const bad = spawnSync(process.execPath, [SCRIPT, leak], { encoding: 'utf8' });
  assert.equal(bad.status, 1);
  assert.ok(!(bad.stdout + bad.stderr).includes(A20));
  assert.match(bad.stderr, /:1: secret-assignment/);
  assert.equal(spawnSync(process.execPath, [SCRIPT, ok]).status, 0);
});

test('every tracked file in this repository is clean', () => {
  assert.equal(spawnSync(process.execPath, [SCRIPT]).status, 0);
});
