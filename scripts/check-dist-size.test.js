import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { measure, judge, report, LIMITS } from './check-dist-size.mjs';

const SCRIPT = resolve(dirname(fileURLToPath(import.meta.url)), 'check-dist-size.mjs');
const STUB = '<!doctype html><title>Redirecting</title><meta http-equiv="refresh" content="0;url=/x/"><body></body>';

function synthetic(pages, stubs) {
  const root = mkdtempSync(join(tmpdir(), 'dist-'));
  mkdirSync(join(root, 'wards'));
  mkdirSync(join(root, 'about'));
  for (let i = 0; i < pages; i++) writeFileSync(join(root, 'wards', `p${i}.html`), `<html>${'x'.repeat(3000)}</html>`);
  for (let i = 0; i < stubs; i++) writeFileSync(join(root, 'about', `s${i}.html`), STUB);
  writeFileSync(join(root, 'index.html'), '<html></html>');
  return root;
}

test('counts files, bytes, directories and redirect stubs', () => {
  const m = measure(synthetic(5, 3));
  assert.equal(m.files, 9);
  assert.equal(m.stubs, 3);
  assert.equal(m.dirs[0].name, 'wards');
  assert.equal(m.dirs[0].files, 5);
  assert.equal(m.dirs.find((d) => d.name === 'about').stubs, 3);
  assert.ok(m.bytes > 15000);
  assert.deepEqual(judge(m), { level: 'ok', messages: [] });
  assert.match(report(m, 'x'), /redirect stubs: 3/);
});

test('warns at the warning threshold and fails at the failure threshold', () => {
  const base = { bytes: 0, stubs: 0, big: [], biggestFile: { rel: '', size: 0 }, dirs: [] };
  assert.equal(judge({ ...base, files: LIMITS.warnFiles - 1 }).level, 'ok');
  assert.equal(judge({ ...base, files: LIMITS.warnFiles }).level, 'warn');
  assert.equal(judge({ ...base, files: LIMITS.failFiles - 1 }).level, 'warn');
  assert.equal(judge({ ...base, files: LIMITS.failFiles }).level, 'fail');
});

test('a file over 24 MiB fails', () => {
  const base = { files: 10, bytes: 0, stubs: 0, biggestFile: { rel: '', size: 0 }, dirs: [] };
  const v = judge({ ...base, big: [{ rel: 'data/huge.json', size: 25 * 1048576 }] });
  assert.equal(v.level, 'fail');
  assert.match(v.messages[0], /data\/huge\.json/);
});

test('CLI: exit 0 on a small synthetic dist, 1 on a missing folder', () => {
  const ok = spawnSync(process.execPath, [SCRIPT, synthetic(2, 1)], { encoding: 'utf8' });
  assert.equal(ok.status, 0);
  assert.match(ok.stdout, /files: 4 of 20000/);
  assert.equal(spawnSync(process.execPath, [SCRIPT, join(tmpdir(), 'no-such-dist-folder')]).status, 1);
});

test('CLI: a synthetic dist over the failure threshold fails, over the warning threshold only warns', () => {
  const root = synthetic(5, 0);
  const fail = spawnSync(process.execPath, [SCRIPT, root, '--fail-files', '4'], { encoding: 'utf8' });
  assert.equal(fail.status, 1);
  assert.match(fail.stderr, /FAIL/);
  const warn = spawnSync(process.execPath, [SCRIPT, root, '--warn-files', '4'], { encoding: 'utf8' });
  assert.equal(warn.status, 0);
  assert.match(warn.stderr, /WARN/);
});
