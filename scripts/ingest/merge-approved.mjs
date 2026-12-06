// Merges an approved ingest batch (review/approved/<doc-id>/<batch>.json) into the site's public data
// files, following scripts/import-reviewed.js: only the listed public fields are copied, publishedAt is
// stamped, a record already published with the same values is skipped, a changed duplicate is refused
// (correct it by hand), and the merged file is validated before anything is written. Dry run unless --write.
//
//   node scripts/ingest/merge-approved.mjs review/approved/<doc-id>/<batch>.json [--write]
//
// After --write: npm test (site and data-integrity checks), then node scripts/db/load.mjs --dry-run,
// then the production load in docs/CIVIC_DB.md. This script never connects to a database.
//
// Counties are never added together: county budget rows go to the county's own file, and rows for a
// county that has no file of this kind yet are refused and stay in review/approved.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { isDeepStrictEqual } from 'node:util';
import { createHash } from 'node:crypto';
import { mergeReviewed } from '../import-reviewed.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const FY = /^\d{4}\/\d{2}$/;
const validFy = (fy) => FY.test(fy) && (Number(fy.slice(0, 4)) + 1) % 100 === Number(fy.slice(5));
const readJson = (rel) => JSON.parse(fs.readFileSync(path.join(ROOT, rel), 'utf8'));

// The data files each target writes to, by county. A county missing here has no public file of that kind yet.
export const TARGET_FILES = {
  'wardspend.projects': { nyamira: 'src/data/wardspend.json', kisii: 'src/data/counties/kisii/wardspend.json' },
  'money.years': { nyamira: 'src/data/money.json', kisii: 'src/data/counties/kisii/money.json' },
  'ngcdf.allocations': { nyamira: 'src/data/ngcdf.json', kisii: 'src/data/counties/kisii/ngcdf.json' },
  'audit.findings': { nyamira: 'src/data/audit.json', kisii: 'src/data/counties/kisii/audit.json' },
};

function targetKey(row) {
  if (!row.target_file) return null;
  const base = path.basename(row.target_file, '.json');
  return `${base === 'money' ? 'money' : base}.${row.target_part}`;
}

/** Checks every row must pass before it can reach a public file, whatever the queue file says. */
export function checkApprovedRow(row) {
  const problems = [];
  if (row.status !== 'approved') problems.push('not approved');
  if (!row.reviewed_by || !row.reviewed_on) problems.push('no reviewer or review date');
  if (row.reviewed_by && row.reviewed_by === row.extracted_by && row.solo_founder !== true) problems.push('reviewed by the person who extracted it');
  if (Object.values(row.confidence ?? {}).includes('failed')) problems.push('has a failed field');
  if (!row.source_document?.sha256 || !row.source_document?.title) problems.push('no source document (title and sha256)');
  if (row.page == null) problems.push('no page reference');
  if (!['OFFICIAL_RECORD', 'AUDIT_FINDING'].includes(row.verification_status)) problems.push(`verification status ${row.verification_status}`);
  if (row.target_table === 'audit_finding' && row.verification_status !== 'AUDIT_FINDING') problems.push('audit rows must be AUDIT_FINDING');
  return problems;
}

const sourceId = (sd) => `ingest-${sd.doc_id}`;

// Project ids, the same rule as scripts/project-ids.py: an existing id for the same ward and normalised
// name is reused, then a reviewed alias, else 'P-' + the first 7 hex digits of sha1(ward|name).
const DROP = new Set(['construction', 'completion', 'renovation', 'renovations', 'rehabilitation', 'upgrading', 'equipping',
  'purchase', 'repair', 'repairs', 'fencing', 'of', 'and', 'the']);
export function normaliseProjectName(name) {
  const text = name.toLowerCase().replaceAll('&', ' and ').replaceAll('road routine maintenance:', ' ');
  const words = [...text].map((ch) => (/[\p{L}\p{N}]/u.test(ch) || /\s/.test(ch) ? ch : ' ')).join('').split(/\s+/).filter(Boolean);
  while (words.length && DROP.has(words[0])) words.shift();
  return words.join(' ');
}
export const projectKey = (p) => `${p.ward || 'county'}|${normaliseProjectName(p.name)}`;
export const generatedProjectId = (key) => `P-${createHash('sha1').update(key, 'utf8').digest('hex').slice(0, 7)}`;

export function assignProjectIds(existing, added, aliases = {}) {
  const idsByKey = new Map();
  const keysById = new Map();
  for (const p of existing) {
    if (!p.projectId) continue;
    const k = projectKey(p);
    (idsByKey.get(k) ?? idsByKey.set(k, new Set()).get(k)).add(p.projectId);
    (keysById.get(p.projectId) ?? keysById.set(p.projectId, new Set()).get(p.projectId)).add(k);
  }
  for (const p of added) {
    const k = projectKey(p);
    const ids = idsByKey.get(k);
    if (ids?.size > 1) throw new Error(`wardspend: ${k} has more than one existing project id`);
    let id = ids ? [...ids][0] : aliases[k]?.projectId;
    if (!id) {
      id = generatedProjectId(k);
      const holders = keysById.get(id);
      if (holders && !holders.has(k)) throw new Error(`wardspend: project id collision for ${k} (${id}); add a reviewed alias`);
    }
    p.projectId = id;
    (idsByKey.get(k) ?? idsByKey.set(k, new Set()).get(k)).add(id);
    (keysById.get(id) ?? keysById.set(id, new Set()).get(id)).add(k);
  }
}

/** Same rule as mergeReviewed, for records with no id of their own: match on a key, compare the listed fields. */
export function mergeByKey({ existing, items, key, compare, publishedAt, validate }) {
  const byKey = new Map(existing.map((r) => [key(r), r]));
  const added = [];
  const skipped = [];
  for (const item of items) {
    const current = byKey.get(key(item));
    if (current) {
      if (compare.some((f) => JSON.stringify(current[f] ?? null) !== JSON.stringify(item[f] ?? null))) {
        throw new Error(`${key(item)} is already published with different values (${compare.map((f) => `${f}: ${current[f]} vs ${item[f]}`).join(', ')}); correct it by hand.`);
      }
      skipped.push(key(item));
      continue;
    }
    const record = { ...item, publishedAt };
    added.push(record);
    byKey.set(key(item), record);
  }
  const merged = [...existing, ...added];
  validate(merged);
  return { merged, added, skipped };
}

function ensureSource(sources, entry) {
  const found = sources.find((s) => s.id === entry.id);
  if (found) {
    if (found.title !== entry.title || (found.url ?? null) !== (entry.url ?? null)) throw new Error(`source ${entry.id} already exists with a different title or url`);
    return false;
  }
  sources.push(entry);
  return true;
}

function wardSet(register, county) {
  return new Set(register.wards.filter((w) => w.county === county).map((w) => w.slug));
}
const countyName = (county) => (county === 'kisii' ? 'Kisii' : 'Nyamira');

const MERGERS = {
  'wardspend.projects'(data, rows, ctx) {
    const nyWards = wardSet(ctx.register, ctx.county);
    const sd = rows[0].source_document;
    const sid = sourceId(sd);
    const items = rows.map((r) => ({
      ward: r.fields.ward, location: r.confidence?.ward === 'exact' ? r.raw?.ward || null : null, fy: r.fields.fy, name: r.fields.name, department: r.fields.department ?? null,
      amount: r.fields.amount, kind: r.fields.kind ?? 'budgeted', status: null, sourceId: sid, page: `p.${r.page}`, reviewedAt: r.reviewed_on,
    }));
    const sources = [...data.sources];
    const newSource = ensureSource(sources, { id: sid, title: sd.title, url: sd.url ?? null, date: sd.date ?? null });
    const res = mergeByKey({
      existing: data.projects, items, publishedAt: ctx.publishedAt,
      key: (p) => [p.ward, p.fy, p.kind, p.name].join('|'),
      compare: ['amount', 'department'],
      validate: (merged) => {
        const ids = new Set(sources.map((s) => s.id));
        for (const p of merged) {
          if (p.ward && !nyWards.has(p.ward)) throw new Error(`wardspend: ${p.ward} is not a ${countyName(ctx.county)} ward in the register`);
          if (!ids.has(p.sourceId)) throw new Error(`wardspend: unknown sourceId ${p.sourceId}`);
        }
        for (const p of merged.slice(data.projects.length)) {
          if (!validFy(p.fy)) throw new Error(`wardspend: bad financial year ${p.fy}`);
          if (!Number.isInteger(p.amount) || p.amount < 0) throw new Error(`wardspend: amount for ${p.name} must be whole shillings`);
          // A published ward total must still equal its lines (src/lib/project-amounts.test.js).
          const total = data.wardTotals.find((t) => t.ward === p.ward && t.fy === p.fy && t.kind === p.kind);
          if (total) throw new Error(`wardspend: ${p.ward} ${p.fy} ${p.kind} has a published ward total; adding lines would break it. Update wardTotals by hand first.`);
        }
      },
    });
    assignProjectIds(data.projects, res.added, ctx.aliases ?? {});
    return { next: { ...data, sources, projects: res.merged }, ...res, newSource, appends: [['sources', newSource ? [sources.at(-1)] : []], ['projects', res.added]] };
  },

  'money.years'(data, rows, ctx) {
    const county = ctx.county;
    const isArray = Array.isArray(data);
    const years = isArray ? data : data.years;
    const sd = rows[0].source_document;
    const items = rows.map((r) => {
      const y = {
        fy: r.fields.fy, budget: r.fields.budget / 1e6, spent: r.fields.spent / 1e6,
        src: sd.url ?? null, page: `${county === 'kisii' ? 'Kisii' : 'Nyamira'} row, p.${r.page}`, source: sd.title, sha256: sd.sha256,
        absorptionPrinted: r.fields.absorption ?? null, reviewedAt: r.reviewed_on,
      };
      if (isArray) y.unit = 'KSh million';
      return y;
    });
    const res = mergeByKey({
      existing: years, items, publishedAt: ctx.publishedAt, key: (y) => y.fy, compare: ['budget', 'spent'],
      validate: (merged) => {
        for (const y of merged.slice(years.length)) {
          if (!validFy(y.fy)) throw new Error(`money: bad financial year ${y.fy}`);
          if (!y.src || !y.page) throw new Error(`money: ${y.fy} needs the source url and page (data-integrity test)`);
          if (y.spent > y.budget * 1.02) throw new Error(`money: ${y.fy} spent ${y.spent} is above budget ${y.budget}; check the columns`);
        }
      },
    });
    return { next: isArray ? res.merged : { ...data, years: res.merged }, ...res, appends: [[isArray ? null : 'years', res.added]] };
  },

  'ngcdf.allocations'(data, rows, ctx) {
    const names = new Set(ctx.register.constituencies.filter((c) => c.county === ctx.county).map((c) => c.name));
    const sd = rows[0].source_document;
    const sid = sourceId(sd);
    const sources = [...data.sources];
    const newSource = ensureSource(sources, { id: sid, title: sd.title, publisher: sd.issuer ?? null, url: sd.url ?? null, date: sd.date ?? null, kind: 'official' });
    const items = rows.map((r) => ({ constituency: r.fields.constituency, fy: r.fields.fy, amountKsh: r.amount_recorded?.amountKsh != null ? Number(r.amount_recorded.amountKsh) : r.fields.amountKsh, sourceId: sid, page: r.extraction_method === 'api-json' ? `API row FY ${r.raw?.fy ?? r.fields.fy} (Allocations feed, ngcdf.go.ke/allocations/)` : `p.${r.page}`, reviewedAt: r.reviewed_on }));
    const res = mergeByKey({
      existing: data.allocations, items, publishedAt: ctx.publishedAt, key: (a) => `${a.constituency}|${a.fy}`, compare: ['amountKsh'],
      validate: (merged) => {
        for (const a of merged.slice(data.allocations.length)) {
          if (!names.has(a.constituency)) throw new Error(`ngcdf: ${a.constituency} is not a ${countyName(ctx.county)} constituency`);
          if (!validFy(a.fy)) throw new Error(`ngcdf: bad financial year ${a.fy}`);
          if (!Number.isFinite(a.amountKsh) || a.amountKsh < 0) throw new Error(`ngcdf: bad amount for ${a.constituency} ${a.fy}`);
        }
      },
    });
    return { next: { ...data, sources, allocations: res.merged }, ...res, newSource, appends: [['sources', newSource ? [sources.at(-1)] : []], ['allocations', res.added]] };
  },

  'audit.findings'(data, rows, ctx) {
    const nyWards = wardSet(ctx.register, ctx.county);
    const sd = rows[0].source_document;
    const sid = sourceId(sd);
    const first = rows[0].fields;
    const sources = [...data.sources];
    const newSource = ensureSource(sources, { id: sid, title: sd.title, entity: first.entity, fy: first.fy, url: sd.url ?? null, date: sd.date ?? null });
    const prefix = (entity) => (/assembly/i.test(entity) ? 'asm' : /executive/i.test(entity) ? 'exec' : entity.toLowerCase().replace(/[^a-z0-9]+/g, '-'));
    const refSlug = (ref) => String(ref).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    const fields = ['id', 'entity', 'fy', 'section', 'title', 'amountKsh', 'summary', 'ward', 'project', 'sourceId', 'page', 'statusLater', 'reviewedAt'];
    const exported = {
      items: rows.map((r) => ({
        id: `${prefix(r.fields.entity)}-${r.fields.fy.replace('/', '')}-ref-${refSlug(r.fields.ref)}`, entity: r.fields.entity, fy: r.fields.fy,
        section: r.fields.section ?? 'other', title: r.fields.title, amountKsh: r.fields.amountKsh ?? null, summary: r.fields.summary ?? null,
        ward: r.fields.ward ?? null, project: null, sourceId: sid, page: r.page, statusLater: null, reviewedAt: r.reviewed_on,
      })),
    };
    const before = data.findings.length;
    const { merged, added } = mergeReviewed({
      existing: data.findings, exported, publishedAt: ctx.publishedAt, fields,
      validate: (list) => {
        const ids = new Set();
        const known = new Set(sources.map((s) => s.id));
        for (const f of list) {
          if (ids.has(f.id)) throw new Error(`audit: duplicate finding id ${f.id}`);
          ids.add(f.id);
          if (!known.has(f.sourceId)) throw new Error(`audit: unknown sourceId ${f.sourceId}`);
          if (f.ward && !nyWards.has(f.ward)) throw new Error(`audit: ${f.ward} is not a ${countyName(ctx.county)} ward`);
        }
        for (const f of list.slice(before)) if (!validFy(f.fy)) throw new Error(`audit: bad financial year ${f.fy}`);
      },
    });
    return { next: { ...data, sources, findings: merged }, merged, added, appends: [['sources', newSource ? [sources.at(-1)] : []], ['findings', added]], skipped: exported.items.filter((i) => !added.some((a) => a.id === i.id)).map((i) => i.id), newSource };
  },
};

/** Finds the [ and ] of the array at a top-level key (or the root array when key is null). */
function arraySpan(text, key) {
  const skipString = (j) => {
    j++;
    while (text[j] !== '"') j += text[j] === '\\' ? 2 : 1;
    return j;
  };
  const closeOf = (open) => {
    let d = 0;
    for (let j = open; j < text.length; j++) {
      if (text[j] === '"') j = skipString(j);
      else if (text[j] === '[' || text[j] === '{') d++;
      else if (text[j] === ']' || text[j] === '}') {
        d--;
        if (d === 0) return j;
      }
    }
    throw new Error('unbalanced JSON');
  };
  if (key === null) {
    const open = text.indexOf('[');
    return [open, closeOf(open)];
  }
  let depth = 0;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === '"') {
      const end = skipString(i);
      if (depth === 1 && JSON.parse(text.slice(i, end + 1)) === key && /^\s*:\s*\[/.test(text.slice(end + 1))) {
        const open = text.indexOf('[', end);
        return [open, closeOf(open)];
      }
      i = end;
    } else if (c === '{' || c === '[') depth++;
    else if (c === '}' || c === ']') depth--;
  }
  throw new Error(`no array "${key}" in the file`);
}

/** Appends records to arrays in the file's own text, so existing lines (and number formats such as 8646.30) stay as they are. */
export function appendRecords(text, appends) {
  const indent = (text.match(/^[[{]\r?\n( +)/) ?? [null, '  '])[1];
  let out = text;
  for (const [key, items] of appends) {
    if (!items.length) continue;
    const [open, close] = arraySpan(out, key);
    const level = key === null ? 1 : 2;
    const pad = indent.repeat(level);
    const body = items.map((it) => JSON.stringify(it, null, indent.length).split('\n').map((l) => pad + l).join('\n')).join(',\n');
    const inner = out.slice(open + 1, close);
    if (inner.trim() === '') {
      out = `${out.slice(0, open + 1)}\n${body}\n${indent.repeat(level - 1)}${out.slice(close)}`;
    } else {
      const lastNonWs = open + 1 + inner.trimEnd().length;
      out = `${out.slice(0, lastNonWs)},\n${body}${out.slice(lastNonWs)}`;
    }
  }
  return out;
}

/**
 * Plans the merge of one approved batch. Pure apart from reading the given data loader.
 * Returns { plans: [{ file, county, target, added, skipped, next, after }], refused: [{ row_id, reason }] }.
 */
export function planMerge(batch, { load, register, publishedAt, aliases = {} }) {
  const refused = [];
  const groups = new Map();
  for (const row of batch.rows) {
    if (row.merged_at) continue;
    const problems = checkApprovedRow(row);
    if (problems.length) { refused.push({ row_id: row.row_id, reason: problems.join('; ') }); continue; }
    const key = targetKey(row);
    if (!key) { refused.push({ row_id: row.row_id, reason: 'no target file (generic template); use the approved rows by hand' }); continue; }
    if (!MERGERS[key]) { refused.push({ row_id: row.row_id, reason: `no merger for ${key}` }); continue; }
    const county = row.fields.county;
    const file = TARGET_FILES[key][county];
    if (!file) {
      refused.push({ row_id: row.row_id, reason: `no public ${key} file for ${county ?? 'an unknown county'} yet; the row stays in review/approved (counties are never mixed)` });
      continue;
    }
    if (row.target_file !== file) {
      refused.push({ row_id: row.row_id, reason: `row targets ${row.target_file} but ${county} rows of this kind belong in ${file}` });
      continue;
    }
    const gk = `${file}|${county}|${key}`;
    if (!groups.has(gk)) groups.set(gk, { file, county, key, rows: [] });
    groups.get(gk).rows.push(row);
  }
  const plans = [];
  for (const g of groups.values()) {
    const res = MERGERS[g.key](load(g.file), g.rows, { register, publishedAt, aliases, county: g.county });
    plans.push({ file: g.file, county: g.county, target: g.key, rows: g.rows.map((r) => r.row_id), added: res.added, skipped: res.skipped, next: res.next, appends: res.appends, newSource: res.newSource, after: res.after });
  }
  return { plans, refused };
}

function main() {
  const [batchPath, mode] = process.argv.slice(2);
  if (!batchPath || (mode && mode !== '--write')) throw new Error('Usage: node scripts/ingest/merge-approved.mjs <review/approved/...json> [--write]');
  const write = mode === '--write';
  const batch = JSON.parse(fs.readFileSync(batchPath, 'utf8'));
  const register = readJson('src/data/ward-register.json');
  const publishedAt = new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');
  const aliases = readJson('data-src/project-id-overrides.json').aliases ?? {};
  const { plans, refused } = planMerge(batch, { load: readJson, register, publishedAt, aliases });
  console.log(`${write ? 'Merging' : 'Dry run for'} ${batch.batch_id}`);
  for (const r of refused) console.warn(`Not merged ${r.row_id}: ${r.reason}`);
  for (const p of plans) {
    console.log(`${p.file} (${p.county}, ${p.target}): ${write ? 'adding' : 'would add'} ${p.added.length}, already published ${p.skipped.length}${p.newSource ? ', plus its source entry' : ''}`);
    for (const a of p.added) console.log(`  + ${a.id ?? a.fy ?? ''} ${a.ward ?? a.constituency ?? ''} ${a.name ?? a.title ?? ''} ${a.amount ?? a.amountKsh ?? (a.budget != null ? `budget ${a.budget}m spent ${a.spent}m` : '')}`.replace(/\s+/g, ' '));
    if (p.after && p.added.length) console.log(`  ${p.after}`);
  }
  if (!write) {
    console.log('Nothing written. Add --write to change the files, then run npm test and node scripts/db/load.mjs --dry-run.');
    return;
  }
  const stamp = new Date().toISOString().slice(0, 10);
  for (const p of plans) {
    if (!p.added.length && !p.newSource) continue;
    const file = path.join(ROOT, p.file);
    const text = appendRecords(fs.readFileSync(file, 'utf8'), p.appends);
    if (!isDeepStrictEqual(JSON.parse(text), p.next)) throw new Error(`${p.file}: the edited text does not match the planned merge; nothing written to it`);
    fs.writeFileSync(file, text);
    for (const row of batch.rows) if (p.rows.includes(row.row_id)) Object.assign(row, { merged_at: stamp, merged_into: p.file });
  }
  fs.writeFileSync(batchPath, `${JSON.stringify(batch, null, 2)}\n`);
  console.log('Written. Next: npm test, then node scripts/db/load.mjs --dry-run, then the production load (docs/CIVIC_DB.md step 4).');
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try { main(); } catch (err) { console.error(`Refused: ${err.message}`); process.exit(1); }
}
