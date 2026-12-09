#!/usr/bin/env node
/**
 * Split docs/DECISIONS.md (one big numbered table) into one short record per decision, losslessly.
 *
 *   node scripts/split-decisions.mjs --write    # one-off: write docs/decisions/NNN-title.md, _manifest.json and
 *                                               # rewrite docs/DECISIONS.md as an index with links
 *   node scripts/split-decisions.mjs --check    # re-join the records and verify them against the manifest
 *   node scripts/split-decisions.mjs --join     # print the re-joined original table to stdout
 *
 * A few original rows have only two cells (no Why cell); they are kept as they are (why is null).
 * The manifest also keeps the original row order, because the table is not strictly in number order.
 * Nothing about a decision's text is changed: each record stores the Decision and Why cells verbatim, and
 * joinDecisions() rebuilds the original file byte for byte. The manifest keeps the original header, the text after
 * the last row, the row count and a SHA-256 of the original, so a test can prove the split was lossless.
 * Decisions added after the split (numbers not in the manifest order) are plain records and are not part of that hash.
 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const DOCS = join(ROOT, 'docs');
const DEC_DIR = join(DOCS, 'decisions');
const MANIFEST = join(DEC_DIR, '_manifest.json');
const ROW = /^\| (\d+) \| (.*)$/;
const SEP = ' | ';

export const sha256 = (s) => createHash('sha256').update(s, 'utf8').digest('hex');

/** Parse the original table into { header, rows, tail }. Throws if it cannot be done losslessly. */
export function parseDecisions(text) {
  const lines = text.split('\n');
  const first = lines.findIndex((l) => /^\| \d+ \| /.test(l));
  if (first < 0) throw new Error('no numbered rows found');
  let last = first;
  while (last + 1 < lines.length && lines[last + 1].startsWith('|')) last++;
  const rows = [];
  for (let i = first; i <= last; i++) {
    const m = ROW.exec(lines[i]);
    if (!m) throw new Error(`line ${i + 1} is not a numbered row`);
    // A row may lack the closing pipe (kept as is, listed in the manifest as unclosed).
    const closed = m[2].endsWith(' |');
    const body = closed ? m[2].slice(0, -2) : m[2];
    // Split at the first " | " after the number; a row with no further separator has no Why cell.
    const at = body.indexOf(SEP);
    rows.push(at < 0 ? { n: Number(m[1]), decision: body, why: null, closed }
      : { n: Number(m[1]), decision: body.slice(0, at), why: body.slice(at + SEP.length), closed });
  }
  const header = lines.slice(0, first).join('\n') + '\n';
  const tail = last + 1 < lines.length ? '\n' + lines.slice(last + 1).join('\n') : '';
  return { header, rows, tail };
}

export function rowLine(r) {
  const end = r.closed === false ? '' : ' |';
  return r.why === null ? `| ${r.n} | ${r.decision}${end}` : `| ${r.n} | ${r.decision} | ${r.why}${end}`;
}

export function shortTitle(decision) {
  const bold = /\*\*(.+?)\*\*/.exec(decision);
  let t = (bold ? bold[1] : decision).replace(/\s+/g, ' ').trim().replace(/[.:;,]+$/, '');
  if (t.length > 90) t = t.slice(0, 87).trimEnd() + '...';
  return t;
}

export function slugify(title) {
  const s = title.normalize('NFKD').replace(/[^\x00-\x7f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  return s.slice(0, 50).replace(/-+$/, '') || 'decision';
}

export const recordName = (r) => `${String(r.n).padStart(3, '0')}-${slugify(shortTitle(r.decision))}.md`;

export function recordText(r) {
  const why = r.why === null ? '' : `\n\n**Why.** ${r.why}`;
  return `# Decision ${r.n}: ${shortTitle(r.decision)}\n\n**Decision.** ${r.decision}${why}\n\n[Back to the decisions index](../DECISIONS.md)\n`;
}

export function parseRecord(text) {
  const lines = text.split('\n');
  const h = /^# Decision (\d+): /.exec(lines[0] ?? '');
  if (!h || !lines[2]?.startsWith('**Decision.** ')) throw new Error('not a decision record');
  const why = lines[4]?.startsWith('**Why.** ') ? lines[4].slice('**Why.** '.length) : null;
  return { n: Number(h[1]), decision: lines[2].slice('**Decision.** '.length), why };
}

/** Rebuild the original file from the header, the records, their original order and the tail. */
export function joinDecisions(header, records, tail, order = records.map((r) => r.n), unclosed = []) {
  const byNumber = new Map(records.map((r) => [r.n, { ...r, closed: !unclosed.includes(r.n) }]));
  return header + order.map((n) => rowLine(byNumber.get(n))).join('\n') + tail;
}

export function indexText(intro, rows) {
  const out = [
    '# Decisions log',
    '',
    intro,
    '',
    'Each decision is its own short record in [`docs/decisions/`](decisions/), named `NNN-title.md`. To add one, create the next record there and add its row at the bottom of this table. The wording of a decision is never edited when records are reorganised; the split of the original single table was done by `scripts/split-decisions.mjs` and is verified by a test that re-joins the records to the original (hash in `docs/decisions/_manifest.json`).',
    '',
    '| # | Decision | Record |',
    '|---|---|---|',
  ];
  for (const r of rows) out.push(`| ${r.n} | ${shortTitle(r.decision)} | [${String(r.n).padStart(3, '0')}](decisions/${recordName(r)}) |`);
  return out.join('\n') + '\n';
}

export function readRecords(dir = DEC_DIR) {
  return readdirSync(dir).filter((f) => /^\d{3}-.*\.md$/.test(f)).sort()
    .map((f) => ({ file: f, ...parseRecord(readFileSync(join(dir, f), 'utf8')) }));
}

export function verify(dir = DEC_DIR) {
  const manifest = JSON.parse(readFileSync(join(dir, '_manifest.json'), 'utf8'));
  const records = readRecords(dir).filter((r) => manifest.order.includes(r.n));
  if (records.length !== manifest.count) throw new Error(`expected ${manifest.count} records, found ${records.length}`);
  const joined = joinDecisions(manifest.header, records, manifest.tail, manifest.order, manifest.unclosed);
  if (sha256(joined) !== manifest.sha256) throw new Error('re-joined text does not match the original (sha256 differs)');
  return joined;
}

function write() {
  const path = join(DOCS, 'DECISIONS.md');
  if (existsSync(MANIFEST)) throw new Error('docs/decisions/_manifest.json exists: already split');
  const text = readFileSync(path, 'utf8');
  const { header, rows, tail } = parseDecisions(text);
  const unclosed = rows.filter((r) => !r.closed).map((r) => r.n);
  if (joinDecisions(header, rows, tail, rows.map((r) => r.n), unclosed) !== text) throw new Error('round trip failed; refusing to write');
  const seen = new Set();
  for (const r of rows) {
    if (seen.has(r.n)) throw new Error(`duplicate decision number ${r.n}`);
    seen.add(r.n);
    if (parseRecord(recordText(r)).decision !== r.decision) throw new Error(`record ${r.n} does not round trip`);
  }
  mkdirSync(DEC_DIR, { recursive: true });
  for (const r of rows) writeFileSync(join(DEC_DIR, recordName(r)), recordText(r));
  writeFileSync(MANIFEST, JSON.stringify({ source: 'docs/DECISIONS.md', count: rows.length, order: rows.map((r) => r.n), unclosed, sha256: sha256(text), header, tail }, null, 2) + '\n');
  const intro = header.split('\n').filter((l) => l.trim() && !l.startsWith('#') && !l.startsWith('|'))[0];
  writeFileSync(path, indexText(intro, rows));
  verify();
  console.log(`split-decisions: wrote ${rows.length} records and the index; re-join verified.`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const mode = process.argv[2];
  if (mode === '--write') write();
  else if (mode === '--check') { verify(); console.log('split-decisions: re-joined records match the original.'); }
  else if (mode === '--join') process.stdout.write(verify());
  else { console.error('usage: split-decisions.mjs --write | --check | --join'); process.exitCode = 2; }
}
