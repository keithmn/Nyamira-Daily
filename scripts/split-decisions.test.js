import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  parseDecisions, joinDecisions, recordText, parseRecord, recordName, shortTitle, slugify, verify, readRecords, sha256,
} from './split-decisions.mjs';

const DOCS = resolve(dirname(fileURLToPath(import.meta.url)), '..', 'docs');

const SAMPLE = [
  '# Decisions log', '', 'Intro line.', '', '| # | Decision | Why |', '|---|---|---|',
  '| 2 | **Second, listed first** (1 Nov 2026) | Because. |',
  '| 1 | **First** with `a | b` inside | Reason one | with a pipe |',
  '| 3 | **Two cells only** and nothing else |',
  '| 4 | **No closing pipe** | Why four',
].join('\n') + '\n';

test('split and re-join is byte for byte lossless, including odd rows and row order', () => {
  const { header, rows, tail } = parseDecisions(SAMPLE);
  assert.equal(rows.length, 4);
  assert.equal(rows[2].why, null);
  assert.equal(rows[3].closed, false);
  const records = rows.map((r) => parseRecord(recordText(r)));
  const unclosed = rows.filter((r) => !r.closed).map((r) => r.n);
  assert.equal(joinDecisions(header, records, tail, rows.map((r) => r.n), unclosed), SAMPLE);
});

test('text after the table is preserved', () => {
  const text = SAMPLE + '\nA note after the table.\n';
  const { header, rows, tail } = parseDecisions(text);
  assert.equal(joinDecisions(header, rows, tail, rows.map((r) => r.n), rows.filter((r) => !r.closed).map((r) => r.n)), text);
});

test('titles and file names are short and safe', () => {
  assert.equal(shortTitle('**Static site with Astro 5**, plain HTML output'), 'Static site with Astro 5');
  assert.equal(slugify('Ward receipt: "quoted" – and more'), 'ward-receipt-quoted-and-more');
  assert.match(recordName({ n: 7, decision: '**Seven**' }), /^007-seven\.md$/);
  assert.ok(slugify('x'.repeat(200)).length <= 50);
});

test('the real records re-join to the original DECISIONS.md (sha256 in the manifest)', () => {
  const joined = verify();
  const manifest = JSON.parse(readFileSync(join(DOCS, 'decisions', '_manifest.json'), 'utf8'));
  assert.equal(sha256(joined), manifest.sha256);
  assert.equal(manifest.order.length, manifest.count);
  assert.ok(joined.startsWith('# Decisions log\n'));
  assert.equal(manifest.sha256, 'de62892f7193c4d653d458cfc99eea12126d396715088dea4c2bbf28674b7b8b');
});

test('DECISIONS.md is an index that links every record, and every link resolves', () => {
  const index = readFileSync(join(DOCS, 'DECISIONS.md'), 'utf8');
  for (const r of readRecords(join(DOCS, 'decisions'))) {
    assert.ok(index.includes(`](decisions/${r.file})`), `index does not link ${r.file}`);
    assert.ok(existsSync(join(DOCS, 'decisions', r.file)));
  }
  for (const [, link] of index.matchAll(/\]\((decisions\/[^)]+)\)/g)) assert.ok(existsSync(join(DOCS, link)), link);
});
