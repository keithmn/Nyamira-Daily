import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

test('copy check: no new vocabulary violations beyond the baseline', () => {
  const r = spawnSync(process.execPath, ['scripts/check-vocabulary.mjs'], { cwd: root, encoding: 'utf8' });
  console.log(r.stdout.trim());
  assert.equal(r.status, 0, r.stderr || r.stdout);
});
