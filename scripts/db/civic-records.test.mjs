// Pure tests for migration 0009's mapping: assembly records and statistics (no database).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { readSiteData, repoRoot } from './lib/read-data.mjs';
import { buildRows, provenance, slugify, makeIdFactory } from './lib/map.mjs';
import { withholdNames, knbsVolume, tableOf, buildStatisticRows, NAME_WITHHELD } from './lib/map-records.mjs';

const data = readSiteData();
const { tables } = buildRows(data);

test('names after an honorific or an office word are withheld; offices and wards stay', () => {
  assert.equal(withholdNames('moved by Hon. Matwere (Bonyamatuta Ward).'), `moved by ${NAME_WITHHELD} (Bonyamatuta Ward).`);
  assert.equal(withholdNames('Motion for the removal of Governor Amos Kimwomi Nyaribo by impeachment'), `Motion for the removal of Governor ${NAME_WITHHELD} by impeachment`);
  assert.equal(withholdNames("the appointment of Dr. Peris Nyaboke Mong'are (Oroko) as CECM"), `the appointment of ${NAME_WITHHELD} as CECM`);
  assert.equal(withholdNames('VETTING OF THE NOMINEE MR JAMES OKEMWA NTABO FOR APPOINTMENT'), `VETTING OF THE NOMINEE ${NAME_WITHHELD} FOR APPOINTMENT`);
  assert.equal(withholdNames('Vetting of Nominee to Deputy Governor County Government of Nyamira'), 'Vetting of Nominee to Deputy Governor County Government of Nyamira');
  assert.equal(withholdNames("the Governor's memorandum"), "the Governor's memorandum");
  assert.equal(withholdNames(null), null);
});

test('assembly records: acts, bills, sittings and both counties\' listed documents, each with a source and a page', () => {
  const rows = tables.assembly_record;
  const kinds = (k) => rows.filter((r) => r.record_kind === k).length;
  assert.equal(kinds('act'), data.assembly.acts.length);
  assert.equal(kinds('bill'), data.assembly.bills.length);
  assert.equal(kinds('sitting'), data.assembly.sittings.length);
  assert.equal(kinds('document'), data.livingAssembly.documents.length);
  assert.deepEqual([...new Set(rows.map((r) => r.county_id))].sort(), ['kisii', 'nyamira']);
  for (const r of rows) {
    assert.ok(r.source_document_id && r.source_page, `${r.id} has source and page`);
    assert.ok(r.record_date || r.date_text || r.year || r.record_kind === 'document', `${r.id} has a date`);
  }
  const json = JSON.stringify(rows);
  const leaders = JSON.parse(fs.readFileSync(path.join(repoRoot, 'src/data/leaders.json'), 'utf8'));
  for (const l of [...leaders.county, ...leaders.national]) assert.ok(!json.includes(l.name), `${l.office} name not loaded`);
  for (const c of data.assembly.committees) if (c.chair) assert.ok(!json.includes(c.chair), 'committee chairs are not loaded');
  assert.ok(!/\bHon\.\s+[A-Z][a-z]/.test(json), 'no name after Hon.');
});

test('statistics: every figure has a county, a year (or says none is given), a unit, a source and a page', () => {
  const rows = tables.statistic;
  assert.ok(rows.length > 1000);
  for (const r of rows) {
    assert.ok(r.county_id && r.area_level && r.area_name && r.measure && r.unit, r.id);
    assert.ok(typeof r.value === 'number' && Number.isFinite(r.value), r.id);
    assert.ok(r.year !== null || r.period_text, `${r.id} year`);
    assert.ok(r.source_document_id && r.source_page, `${r.id} source`);
  }
  const datasets = new Set(rows.map((r) => r.dataset));
  assert.deepEqual([...datasets].sort(), ['census', 'census_social', 'health', 'schools', 'sublocation']);
  // Both counties' census figures load, each on its own; nothing is summed.
  const pop = (c) => rows.find((r) => r.dataset === 'census' && r.county_id === c && r.area_level === 'county' && r.measure === 'population' && !r.category);
  assert.equal(pop('kisii').value, data.kisiiCensus.county.population);
  assert.equal(pop('nyamira').value, data.census.county.population);
  assert.ok(!rows.some((r) => r.county_id !== 'kisii' && r.county_id !== 'nyamira'));
  // Sub-locations: one row per printed figure, keyed by the full path.
  const subloc = rows.filter((r) => r.dataset === 'sublocation' && r.measure === 'population');
  assert.equal(subloc.length, data.sublocations.rows.length);
  assert.ok(subloc.every((r) => r.area_path.split(' / ').length === 4));
  // Ward rows are tied to a ward and constituency; administrative units sharing a ward name are not loaded.
  for (const r of rows.filter((x) => x.area_level === 'ward')) assert.ok(r.ward_id && r.constituency_id, r.id);
  assert.ok(!JSON.stringify(rows).includes('censusUnitsWithSameName'));
  // No year in the source: no guessed year.
  const undated = rows.filter((r) => r.year === null);
  assert.ok(undated.length > 0 && undated.every((r) => r.period_text === 'No year given in the source'));
});

test('statistics refuse a figure without a source page', () => {
  const ctx = {
    reg: { add: (d) => d.id }, provenance, slugify, makeIdFactory, wardOk: (w) => w, constId: () => null,
    F: { schools: 'schools.json', health: 'health.json' },
  };
  const schools = { checked: '2026-10-24', sources: [{ id: 'X', title: 'X' }], items: [{ indicator: 'Schools', value: 1, unit: 'schools', year: 2020, level: 'county', area: 'Nyamira', sourceId: 'X', page: null }] };
  assert.throws(() => buildStatisticRows({ schools }, ctx), /no page/);
  schools.items[0].page = 'p. 1';
  schools.items[0].sourceId = 'Y';
  assert.throws(() => buildStatisticRows({ schools }, ctx), /unknown sourceId/);
});

test('census volumes and tables are read from the source text', () => {
  assert.equal(knbsVolume('KNBS 2019 KPHC Volume IV: Distribution'), 'IV');
  assert.equal(knbsVolume('https://x/2019-Kenya-population-and-Housing-Census-Volume-1-Population.pdf'), 'I');
  assert.equal(knbsVolume('County CIDP'), null);
  assert.equal(tableOf('KNBS Volume II, Table 2.2a'), 'Table 2.2a');
  assert.equal(tableOf('p. 84, Table I.1'), 'Table I.1');
  assert.equal(tableOf('p.12'), null);
});
