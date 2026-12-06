import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { appendRecords, checkApprovedRow, planMerge } from './merge-approved.mjs';

const register = JSON.parse(readFileSync(new URL('../../src/data/ward-register.json', import.meta.url), 'utf8'));
const SD = { doc_id: 'synthetic-pbb-0123abcd', title: 'Synthetic PBB (test)', issuer: 'Test', date: '2030-07', url: null, sha256: 'a'.repeat(64) };

const row = (over = {}) => ({
  row_id: 'r0001', status: 'approved', reviewed_by: 'rv2', reviewed_on: '2026-12-02', extracted_by: 'ed1', solo_founder: false,
  target_table: 'budget_line', target_file: 'src/data/wardspend.json', target_part: 'projects',
  fields: { ward: 'esise', name: 'Test classroom', amount: 2500000, fy: '2030/31', county: 'nyamira', kind: 'budgeted', department: 'Test' },
  raw: { ward: 'Esise' }, confidence: { ward: 'exact', name: 'exact', amount: 'exact', fy: 'exact', county: 'exact', kind: 'exact', department: 'exact' },
  source_document: SD, page: 43, table_index: 0, row_index: 1, verification_status: 'OFFICIAL_RECORD', ...over,
});

const wardspend = () => ({ checked: 'x', sources: [{ id: 'pbb2526', title: 'PBB', url: null, date: '2025-07' }], projects: [
  { ward: 'esise', fy: '2025/26', name: 'Old line', department: 'Test', amount: 100, kind: 'budgeted', sourceId: 'pbb2526', page: 'p.1' },
], wardTotals: [{ ward: 'esise', fy: '2025/26', kind: 'budgeted', amount: 100 }] });

const files = (data) => (file) => structuredClone(data[file]);
const opts = (data) => ({ load: files(data), register, publishedAt: '2026-12-02T00:00:00Z' });

test('an approved row needs a second person (or a recorded solo-founder review), no failed field and its provenance', () => {
  assert.deepEqual(checkApprovedRow(row()), []);
  assert.match(checkApprovedRow(row({ reviewed_by: 'ed1' })).join(), /extracted it/);
  assert.deepEqual(checkApprovedRow(row({ reviewed_by: 'ed1', solo_founder: true })), []);
  assert.match(checkApprovedRow(row({ confidence: { ward: 'failed' } })).join(), /failed/);
  assert.match(checkApprovedRow(row({ status: 'pending' })).join(), /not approved/);
  assert.match(checkApprovedRow(row({ page: null })).join(), /page/);
  assert.match(checkApprovedRow(row({ source_document: { title: 'x' } })).join(), /source document/);
  assert.match(checkApprovedRow(row({ target_table: 'audit_finding' })).join(), /AUDIT_FINDING/);
});

test('ward projects: new lines are added with their source, published duplicates skipped, changed ones refused', () => {
  const { plans, refused } = planMerge({ rows: [row(), row({ row_id: 'r0002', fields: { ...row().fields, name: 'Old line', fy: '2025/26', amount: 100 } })] }, opts({ 'src/data/wardspend.json': wardspend() }));
  assert.deepEqual(refused, []);
  const [p] = plans;
  assert.equal(p.added.length, 1);
  assert.equal(p.skipped.length, 1);
  const added = p.added[0];
  assert.deepEqual([added.ward, added.fy, added.amount, added.sourceId, added.page, added.publishedAt], ['esise', '2030/31', 2500000, 'ingest-synthetic-pbb-0123abcd', 'p.43', '2026-12-02T00:00:00Z']);
  assert.ok(p.next.sources.some((s) => s.id === 'ingest-synthetic-pbb-0123abcd' && s.title === SD.title));
  assert.throws(() => planMerge({ rows: [row({ fields: { ...row().fields, name: 'Old line', fy: '2025/26', amount: 999 } })] }, opts({ 'src/data/wardspend.json': wardspend() })), /already published with different values/);
});

test('ward projects: a line that would change a published ward total is refused', () => {
  const r = row({ fields: { ...row().fields, fy: '2025/26', name: 'New line' } });
  assert.throws(() => planMerge({ rows: [r] }, opts({ 'src/data/wardspend.json': wardspend() })), /published ward total/);
});

test('Kisii and Nyamira are never mixed: each county goes to its own file, or is refused', () => {
  const cob = (county, file, budget) => row({
    row_id: `r-${county}`, source_document: { ...SD, url: 'https://cob.go.ke/test.pdf' }, target_file: file, target_part: 'years', fields: { county, fy: '2030/31', budget, spent: budget / 2, absorption: 50 },
    confidence: { county: 'exact', fy: 'exact', budget: 'exact', spent: 'exact', absorption: 'exact' },
  });
  const data = { 'src/data/money.json': { unit: 'KSh million', years: [{ fy: '2025/26', budget: 8646.3, spent: 7009.26, src: 'x', page: 'p' }] }, 'src/data/counties/kisii/money.json': [] };
  const { plans, refused } = planMerge({ rows: [cob('nyamira', 'src/data/money.json', 8e9), cob('kisii', 'src/data/counties/kisii/money.json', 12e9)] }, opts(data));
  assert.deepEqual(refused, []);
  const byFile = Object.fromEntries(plans.map((p) => [p.file, p]));
  assert.equal(byFile['src/data/money.json'].added[0].budget, 8000);
  assert.equal(byFile['src/data/counties/kisii/money.json'].added[0].budget, 12000);
  assert.equal(byFile['src/data/counties/kisii/money.json'].added[0].sha256, SD.sha256);
  for (const p of plans) for (const y of p.added) assert.notEqual(y.budget, 20000, 'never summed');
  // A Kisii row pointed at the Nyamira file is refused.
  const wrong = planMerge({ rows: [cob('kisii', 'src/data/money.json', 1e9)] }, opts(data));
  assert.equal(wrong.plans.length, 0);
  assert.match(wrong.refused[0].reason, /belong in src\/data\/counties\/kisii\/money.json/);
  // A county with no public file of this kind is refused and the row stays approved, never folded into another county's file.
  const nowhere = planMerge({ rows: [row({ fields: { ...row().fields, county: 'nakuru' } })] }, { ...opts({}), load: () => { throw new Error('should not load'); } });
  assert.equal(nowhere.plans.length, 0);
  assert.match(nowhere.refused[0].reason, /no public wardspend.projects file for nakuru yet/);
});

const emptyKisii = {
  wardspend: () => ({ checked: null, sources: [], projects: [], wardTotals: [], notes: [] }),
  ngcdf: () => ({ checked: null, sources: [], about: [], allocations: [], projects: [], bursaries: [], audit: [] }),
  audit: () => ({ checked: null, sources: [], opinions: [], findings: [] }),
};

test('Kisii is accepted for every merge target, into its own file, from empty files', () => {
  const data = {
    'src/data/counties/kisii/wardspend.json': emptyKisii.wardspend(),
    'src/data/counties/kisii/ngcdf.json': emptyKisii.ngcdf(),
    'src/data/counties/kisii/audit.json': emptyKisii.audit(),
    'src/data/counties/kisii/money.json': [],
  };
  const ward = row({ row_id: 'k1', target_file: 'src/data/counties/kisii/wardspend.json', fields: { ...row().fields, ward: 'bomariba', county: 'kisii', fy: '2025/26' } });
  const ng = row({
    row_id: 'k2', target_table: 'ngcdf_allocation', target_file: 'src/data/counties/kisii/ngcdf.json', target_part: 'allocations',
    fields: { constituency: 'Bonchari', fy: '2025/26', amountKsh: 182982585, county: 'kisii' },
  });
  const au = row({
    row_id: 'k3', target_table: 'audit_finding', target_file: 'src/data/counties/kisii/audit.json', target_part: 'findings', verification_status: 'AUDIT_FINDING',
    fields: { ref: '1.1', title: 'Unexplained voided transactions', amountKsh: 232358841, summary: 'Voided after approval.', ward: null, county: 'kisii', fy: '2023/24', entity: 'County Executive', section: 'basis' },
  });
  const cob = row({
    row_id: 'k4', target_file: 'src/data/counties/kisii/money.json', target_part: 'years', source_document: { ...SD, url: 'https://cob.go.ke/test.pdf' },
    fields: { county: 'kisii', fy: '2030/31', budget: 12e9, spent: 6e9, absorption: 50 },
  });
  const { plans, refused } = planMerge({ rows: [ward, ng, au, cob] }, opts(data));
  assert.deepEqual(refused, []);
  assert.deepEqual(plans.map((p) => p.file).sort(), [
    'src/data/counties/kisii/audit.json', 'src/data/counties/kisii/money.json', 'src/data/counties/kisii/ngcdf.json', 'src/data/counties/kisii/wardspend.json',
  ]);
  const by = Object.fromEntries(plans.map((p) => [p.target, p]));
  assert.equal(by['wardspend.projects'].added[0].ward, 'bomariba');
  assert.match(by['wardspend.projects'].added[0].projectId, /^P-[0-9a-f]{7}$/);
  assert.equal(by['ngcdf.allocations'].added[0].constituency, 'Bonchari');
  assert.equal(by['audit.findings'].added[0].id, 'exec-202324-ref-1-1');
  assert.equal(by['money.years'].added[0].page, 'Kisii row, p.43');
  for (const p of plans) assert.ok(p.county === 'kisii' && p.file.includes('/kisii/'), 'nothing leaks into a Nyamira file');
});

test('Kisii files refuse Nyamira names, and Nyamira files refuse Kisii names', () => {
  const kisiiWard = row({ row_id: 'x1', target_file: 'src/data/counties/kisii/wardspend.json', fields: { ...row().fields, ward: 'esise', county: 'kisii' } });
  assert.throws(() => planMerge({ rows: [kisiiWard] }, opts({ 'src/data/counties/kisii/wardspend.json': emptyKisii.wardspend() })), /not a Kisii ward/);
  const ngRow = (constituency, county, file) => row({ row_id: 'x2', target_table: 'ngcdf_allocation', target_file: file, target_part: 'allocations', fields: { constituency, fy: '2025/26', amountKsh: 1, county } });
  assert.throws(() => planMerge({ rows: [ngRow('Borabu', 'kisii', 'src/data/counties/kisii/ngcdf.json')] }, opts({ 'src/data/counties/kisii/ngcdf.json': emptyKisii.ngcdf() })), /not a Kisii constituency/);
  assert.throws(() => planMerge({ rows: [ngRow('Bonchari', 'nyamira', 'src/data/ngcdf.json')] }, opts({ 'src/data/ngcdf.json': { ...emptyKisii.ngcdf() } })), /not a Nyamira constituency/);
});

test('an NG-CDF row read from the Board feed keeps its cents and cites the feed row', () => {
  const r = row({
    row_id: 'k5', target_table: 'ngcdf_allocation', target_file: 'src/data/counties/kisii/ngcdf.json', target_part: 'allocations', extraction_method: 'api-json',
    fields: { constituency: 'Bonchari', fy: '2018/19', amountKsh: 109040876, county: 'kisii' }, raw: { fy: '2018/2019' }, amount_recorded: { amountKsh: '109040875.50' },
  });
  const [p] = planMerge({ rows: [r] }, opts({ 'src/data/counties/kisii/ngcdf.json': emptyKisii.ngcdf() })).plans;
  assert.equal(p.added[0].amountKsh, 109040875.5);
  assert.match(p.added[0].page, /^API row FY 2018\/2019/);
});

test('audit findings go through mergeReviewed with ids and stay AUDIT_FINDING', () => {
  const audit = { checked: 'x', sources: [], opinions: [], findings: [] };
  const r = row({
    target_table: 'audit_finding', target_file: 'src/data/audit.json', target_part: 'findings', verification_status: 'AUDIT_FINDING',
    fields: { ref: '1.2', title: 'Unsupported pending bills', amountKsh: 12500000, summary: 'Not supported.', ward: null, county: 'nyamira', fy: '2023/24', entity: 'County Executive', section: 'other' },
    confidence: { ref: 'exact', title: 'exact', amountKsh: 'exact', summary: 'exact', ward: 'exact', county: 'exact', fy: 'exact', entity: 'exact', section: 'exact' },
  });
  const [p] = planMerge({ rows: [r] }, opts({ 'src/data/audit.json': audit })).plans;
  assert.equal(p.added[0].id, 'exec-202324-ref-1-2');
  assert.equal(p.added[0].sourceId, 'ingest-synthetic-pbb-0123abcd');
  assert.equal(p.next.sources[0].entity, 'County Executive');
});

test('generic rows have no target and are never merged', () => {
  const { plans, refused } = planMerge({ rows: [row({ target_file: null, target_table: null, target_part: null })] }, opts({}));
  assert.equal(plans.length, 0);
  assert.match(refused[0].reason, /no target file/);
});

test('appending keeps the file text and number formats as they are', () => {
  const text = '{\n "sources": [\n  {\n   "id": "a"\n  }\n ],\n "years": [\n  {\n   "budget": 8646.30\n  }\n ],\n "empty": []\n}\n';
  const out = appendRecords(text, [['years', [{ budget: 1 }]], ['sources', [{ id: 'b' }]], ['empty', [{ x: 1 }]]]);
  assert.ok(out.includes('"budget": 8646.30'));
  assert.deepEqual(JSON.parse(out), { sources: [{ id: 'a' }, { id: 'b' }], years: [{ budget: 8646.3 }, { budget: 1 }], empty: [{ x: 1 }] });
  assert.ok(out.startsWith(text.slice(0, 30)));
  const arr = appendRecords('[\n  {\n    "fy": "2013/14"\n  }\n]\n', [[null, [{ fy: '2030/31' }]]]);
  assert.deepEqual(JSON.parse(arr), [{ fy: '2013/14' }, { fy: '2030/31' }]);
});

test('new ward lines get project ids: an existing id for the same ward and name is reused, else a generated one', () => {
  const ws = wardspend();
  ws.projects[0].projectId = 'P-1234567';
  const same = row({ fields: { ...row().fields, name: 'Construction of Old line' } }); // normalises to the same key as 'Old line'
  const fresh = row({ row_id: 'r0002', fields: { ...row().fields, name: 'Brand new dispensary' } });
  const [p] = planMerge({ rows: [same, fresh] }, opts({ 'src/data/wardspend.json': ws })).plans;
  assert.equal(p.added[0].projectId, 'P-1234567');
  assert.match(p.added[1].projectId, /^P-[0-9a-f]{7}$/);
});
