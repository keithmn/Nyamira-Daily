import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const DOCS = resolve(dirname(fileURLToPath(import.meta.url)), '..', 'docs');
const STATUSES = new Set(['current', 'draft', 'stale', 'superseded']);
const index = readFileSync(join(DOCS, 'INDEX.md'), 'utf8');

function markdownFiles(dir) {
  const out = [];
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) { if (e.name !== 'decisions') out.push(...markdownFiles(p)); }
    else if (e.name.endsWith('.md')) out.push(relative(DOCS, p).split(sep).join('/'));
  }
  return out;
}

const rows = index.split('\n').filter((l) => l.startsWith('| ['));

test('every docs/**/*.md (except the decision records) is listed in docs/INDEX.md', () => {
  const listed = new Set(rows.map((r) => /^\| \[[^\]]*\]\(([^)]+)\)/.exec(r)[1]));
  const missing = markdownFiles(DOCS).filter((f) => !listed.has(f));
  assert.deepEqual(missing, [], 'add these to docs/INDEX.md');
  assert.ok(listed.has('decisions/'), 'the decisions folder must be listed');
});

test('every index row links something that exists and has four cells and a valid status', () => {
  assert.ok(rows.length > 50);
  for (const row of rows) {
    const cells = row.slice(1, -1).split(' | ').map((c) => c.trim());
    assert.equal(cells.length, 4, row);
    assert.ok(STATUSES.has(cells[3]), row);
    const target = /\]\(([^)]+)\)/.exec(cells[0])[1];
    assert.ok(existsSync(join(DOCS, target)), `${target} does not exist`);
  }
});

test('the index has no em dashes and lists nothing twice', () => {
  assert.ok(!index.includes('—'));
  const targets = rows.map((r) => /\]\(([^)]+)\)/.exec(r)[1]);
  assert.equal(new Set(targets).size, targets.length);
});
