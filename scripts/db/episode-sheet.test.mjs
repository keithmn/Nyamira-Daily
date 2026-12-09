// Tests for the episode data sheet (scripts/db/episode-sheet.mjs, scripts/db/lib/episode.mjs). Offline: rows
// come from the site JSON through buildRows, plus synthetic rows for the edge cases.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { readSiteData, repoRoot } from './lib/read-data.mjs';
import { buildRows } from './lib/map.mjs';
import {
  buildEpisodeSheet, checkOutDir, percent, printedUnit, sumMoney, SHEET_COLUMNS, toCsv, sourcesMarkdown, checksText, TWO_COUNTY_WARNING,
} from './lib/episode.mjs';
import { writeEpisodeFiles, defaultOutDir } from './episode-sheet.mjs';

const siteData = readSiteData();
const base = JSON.parse(JSON.stringify(buildRows(siteData).tables));
const copy = () => JSON.parse(JSON.stringify(base));
const prov = (over = {}) => ({
  source_document_id: 'nyamira-pbb2526', source_page: 'p.1', source_ref: null, retrieved_on: null, entered_by: null, reviewed_by: null,
  origin_file: 'test', source_order: 0, verification_status: 'OFFICIAL_RECORD', verification_note: null, attributes: {}, ...over,
});
const line = (id, over) => ({
  id, money_stream: 'county', county_id: 'nyamira', ward_id: null, financial_year: '2030/31', period_text: null, department: null, programme: null,
  item: 'Test', measure: 'budgeted', stage: null, amount_kes: 100, amount_recorded: null, project_ref: null, ...prov(), ...over,
});

test('data sheet columns are exactly the brief\'s, in order, and the CSV header matches', () => {
  assert.deepEqual(SHEET_COLUMNS, [
    'id', 'label', 'value', 'unit', 'period', 'source_doc', 'table', 'page', 'rounding_note', 'verification_status', 'county',
    'facility', 'ward', 'type', 'budget', 'contractor', 'completion_pct', 'status', 'lat', 'lon', 'location_precision', 'observed_at', 'photo_ids',
    'response_status', 'response_text', 'asked_on',
  ]);
  const r = buildEpisodeSheet(base, { topic: 'budget', ward: 'township' }, { siteData });
  const csv = toCsv(r.rows, SHEET_COLUMNS);
  assert.equal(csv.replace(/^\ufeff/, '').split('\r\n')[0], SHEET_COLUMNS.join(','));
  for (const row of r.rows) assert.deepEqual(Object.keys(row).filter((k) => SHEET_COLUMNS.includes(k)).length, SHEET_COLUMNS.length);
});

test('every sheet row has a source document and a page; rows without go to needs-source and not the sheet', () => {
  const t = copy();
  t.budget_line.push(line('t-nopage', { ward_id: 'township', source_page: null }), line('t-nodoc', { ward_id: 'township', source_document_id: null }), line('t-ok', { ward_id: 'township' }));
  const r = buildEpisodeSheet(t, { topic: 'budget', ward: 'township', fy: '2030/31' });
  assert.deepEqual(r.rows.map((x) => x.id), ['budget_line:t-ok']);
  assert.deepEqual(r.needsSource.map((x) => x.id).sort(), ['budget_line:t-nodoc', 'budget_line:t-nopage']);
  for (const x of buildEpisodeSheet(base, { topic: 'audit', county: 'nyamira' }).rows) assert.ok(x.source_doc && x.page, x.id);
});

test('percentages are computed from the figures shown (same document, county and year) with a rounding note', () => {
  assert.equal(percent(1, 3), 33.3);
  assert.equal(percent(5, 0), null);
  assert.equal(sumMoney([0.1, 0.2]), 0.3);
  assert.equal(printedUnit([2460000000, 7510000000]), 10000000);
  const t = copy();
  t.budget_line.push(
    line('t-b', { measure: 'total_budget', amount_kes: 8000, item: 'County Government (Executive and Assembly)' }),
    line('t-s', { measure: 'total_expenditure', amount_kes: 6000, item: 'County Government (Executive and Assembly)' }),
    line('t-d', { measure: 'development_expenditure', amount_kes: 1000, item: 'County Government (Executive and Assembly)' }),
    line('t-r', { measure: 'recurrent_expenditure', amount_kes: 4000, item: 'County Government (Executive and Assembly)' }),
  );
  const r = buildEpisodeSheet(t, { topic: 'budget', county: 'nyamira', fy: '2030/31' });
  const pct = r.rows.filter((x) => x.id.startsWith('pct:'));
  const absorption = pct.find((x) => /share of the budget spent/.test(x.label));
  assert.equal(absorption.value, 75);
  assert.equal(absorption.unit, 'percent');
  assert.match(absorption.rounding_note, /Computed by this script: spending 6000 \/ budget 8000 x 100.*1 decimal place/);
  assert.equal(pct.find((x) => /development share of spending/.test(x.label)).value, 16.7);
  assert.ok(absorption.source_doc && absorption.page, 'computed rows carry the source too');
  // Parts that do not add up to the printed whole are reported as a mismatch.
  assert.ok(r.checks.some((c) => c.startsWith('MISMATCH') && /development \+ recurrent spending = 5000; total spending printed 6000/.test(c)));
  // A percentage typed in a site file is checked against the recomputed one.
  const county = buildEpisodeSheet(base, { topic: 'budget', county: 'nyamira', fy: '2025/26' }, { siteData });
  assert.ok(county.checks.some((c) => /wage share typed in the site file/.test(c)));
});

test('Kisii and Nyamira are never summed: totals need --county, and a two-county sheet lists each apart, Kisii first, with a warning', () => {
  const two = buildEpisodeSheet(base, { topic: 'budget', fy: '2024/25' }, { siteData });
  assert.equal(two.scope.twoCounty, true);
  assert.equal(two.rows[0].id, 'warning:two-counties');
  assert.equal(two.rows[0].label, TWO_COUNTY_WARNING);
  assert.ok(two.checks[0].startsWith('WARNING'));
  assert.ok(!two.rows.some((x) => x.id.startsWith('total:')), 'no totals without --county');
  const counties = two.rows.slice(1).map((x) => x.county);
  assert.ok(counties.includes('Kisii') && counties.includes('Nyamira'));
  assert.ok(counties.lastIndexOf('Kisii') < counties.indexOf('Nyamira'), 'Kisii listed first, then Nyamira, never interleaved');
  assert.ok(!two.rows.slice(1).some((x) => /rank|more than|less than|compared/i.test(x.label)), 'no ranking words outside the warning');
  const one = buildEpisodeSheet(base, { topic: 'budget', ward: 'township' }, { siteData });
  const totals = one.rows.filter((x) => x.id.startsWith('total:'));
  assert.ok(totals.length > 0);
  assert.ok(totals.every((x) => x.county === 'Nyamira' && /not printed as a total/.test(x.rounding_note)));
  assert.ok(one.checks.some((c) => c.startsWith('MATCH') && /ward total file/.test(c)), 'ward totals agree with the site file');
  assert.throws(() => buildEpisodeSheet(base, { topic: 'budget', county: 'kisii', ward: 'township' }), /does not match/);
});

test('NG-CDF rows are labelled national money; Kisii NG-CDF says it is not collected yet', () => {
  const r = buildEpisodeSheet(base, { topic: 'ngcdf', constituency: 'Borabu', fy: '2024/25' });
  assert.ok(r.rows.length > 0);
  for (const x of r.rows) assert.match(x.label, /National money \(NG-CDF\), not county money/, x.id);
  const t = copy();
  t.contract.push({ ...base.contract.find((c) => c.money_stream === 'ngcdf'), id: 'C-test' });
  const c = buildEpisodeSheet(t, { topic: 'contracts', county: 'nyamira' });
  assert.match(c.rows.find((x) => x.id === 'contract:C-test').label, /^National money \(NG-CDF\)/);
  assert.ok(c.rows.filter((x) => x.id.startsWith('contract:')).every((x) => /^(County money|National money)/.test(x.label)));
  const kisii = buildEpisodeSheet(base, { topic: 'ngcdf', constituency: 'Bonchari' });
  assert.ok(kisii.rows.length > 0);
  for (const x of kisii.rows) assert.match(x.label, /National money \(NG-CDF\), not county money/, x.id);
  assert.match(sourcesMarkdown(r), /national money, shown apart from county money/);
});

test('sensitive or ward-level locations never get coordinates; sensitive ones never get photo ids', () => {
  const t = copy();
  // Bad data on purpose: an exact point on a sensitive place and on its visit.
  t.place.push({ id: 't-sacred', dataset: 'facility', county_id: 'nyamira', ward_id: 'township', name: 'Test sacred site', category: 'Sacred site', subtype: null, level: null, owner: null, lon: 34.9, lat: -0.56, location_precision: 'exact', is_sensitive: true, ...prov({ source_document_id: base.place[0].source_document_id, source_page: 'record x' }) });
  t.place.push({ id: 't-ward', dataset: 'facility', county_id: 'nyamira', ward_id: 'township', name: 'Test clinic', category: 'Health', subtype: null, level: null, owner: null, lon: 34.9, lat: -0.56, location_precision: 'ward_only', is_sensitive: false, ...prov({ source_document_id: base.place[0].source_document_id, source_page: 'record y' }) });
  t.observation.push({ id: 'fo-t1', kind: 'facility_capability', place_id: 't-sacred', road_id: null, ward_id: 'township', observed_on: '2026-11-30', observed_at: '2026-11-30T07:00:00Z', status: 'unknown', is_sensitive: true, location_precision: 'exact', lon: 34.9, lat: -0.56, photo_ids: ['ph-000000000000'], ...prov({ source_document_id: null, source_page: null, verification_status: 'GROUND_VERIFIED', attributes: { place_status: 'open' } }) });
  const r = buildEpisodeSheet(t, { topic: 'facilities', ward: 'township' });
  for (const id of ['place:t-sacred', 'observation:fo-t1', 'place:t-ward']) {
    const row = r.rows.find((x) => x.id === id);
    assert.ok(row, id);
    assert.equal(row.lat, '', `${id} lat`);
    assert.equal(row.lon, '', `${id} lon`);
    assert.notEqual(row.location_precision, 'exact', id);
  }
  const visit = r.rows.find((x) => x.id === 'observation:fo-t1');
  assert.equal(visit.photo_ids, '');
  assert.equal(visit.status, 'open');
  assert.equal(visit.verification_status, 'GROUND_VERIFIED');
  assert.match(visit.page, /visit record fo-t1/);
  const exact = r.rows.find((x) => x.id.startsWith('place:') && x.location_precision === 'exact');
  if (exact) assert.ok(exact.lat !== '' && exact.lon !== '', 'a public exact place keeps its point');
});

test('right-of-reply columns are left empty for the editor', () => {
  for (const topic of ['budget', 'contracts', 'budget-vs-ground']) {
    const r = buildEpisodeSheet(base, { topic, county: 'nyamira', ...(topic === 'budget-vs-ground' ? { ward: 'manga' } : {}) });
    for (const x of r.rows) for (const c of ['response_status', 'response_text', 'asked_on']) assert.equal(x[c], '', `${topic} ${x.id} ${c}`);
  }
});

test('output must be outside the repo; files are written there', () => {
  assert.throws(() => checkOutDir(path.join(repoRoot, 'episodes', 'x'), repoRoot), /outside the repo/);
  assert.throws(() => checkOutDir(repoRoot, repoRoot), /outside the repo/);
  const r = buildEpisodeSheet(base, { topic: 'budget', ward: 'township' }, { siteData });
  assert.throws(() => writeEpisodeFiles(r, path.join(repoRoot, 'tmp-episode')), /outside the repo/);
  assert.ok(!fs.existsSync(path.join(repoRoot, 'tmp-episode')));
  assert.equal(defaultOutDir('budget-nyamira-township', 'C:\\Users\\x'), path.join('C:\\Users\\x', 'GusiiData', 'episodes', 'budget-nyamira-township'));
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'episode-'));
  try {
    const files = writeEpisodeFiles(r, dir, { generatedAt: 'test' });
    for (const f of Object.values(files)) assert.ok(fs.statSync(f).size > 0, f);
    const sources = fs.readFileSync(files.sources, 'utf8');
    assert.match(sources, /^Sources$/m);
    assert.match(sources, /Programme Based Budget 2025\/2026.*Table 18.*https:\/\/.*Verification: Official record\./);
    assert.match(fs.readFileSync(files.checks, 'utf8'), /Mismatches: 0/);
    assert.ok(!sources.includes(String.fromCharCode(0x2014)), 'no em dashes written by the script');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
  assert.match(checksText(r, { generatedAt: 'x' }), /Rows in the sheet: \d+/);
});

test('bad scopes are refused with a plain message', () => {
  assert.throws(() => buildEpisodeSheet(base, { topic: 'gossip' }), /--topic must be one of/);
  assert.throws(() => buildEpisodeSheet(base, { county: 'nairobi' }), /kisii or nyamira/);
  assert.throws(() => buildEpisodeSheet(base, { fy: '2025-26' }), /--fy must look like/);
  assert.throws(() => buildEpisodeSheet(base, { ward: 'nowhere' }), /Unknown ward/);
  assert.equal(buildEpisodeSheet(base, { constituency: 'kitutu-masaba' }).scope.county, 'nyamira');
});
