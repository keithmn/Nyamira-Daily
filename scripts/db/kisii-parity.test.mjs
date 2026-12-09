// Kisii civic data on equal terms with Nyamira's: the loader reads the Kisii files, empty files are valid, and a
// synthetic reviewed batch reaches the civic rows and the episode sheet for Kisii only. Counties are never summed.
import test from 'node:test';
import assert from 'node:assert/strict';
import { DATA_FILES, readSiteData } from './lib/read-data.mjs';
import { buildRows, TABLE_FILES } from './lib/map.mjs';
import { exportWardspendProjects } from './lib/shapes.mjs';
import { buildEpisodeSheet, TWO_COUNTY_WARNING } from './lib/episode.mjs';

const site = () => structuredClone(readSiteData());
const KISII_KEYS = ['kisiiWardspend', 'kisiiNgcdf', 'kisiiContracts', 'kisiiAudit'];

test('the loader reads the four Kisii files, and each has the same top-level keys as its Nyamira file', () => {
  const data = readSiteData();
  const nyamira = { kisiiWardspend: 'wardspend', kisiiNgcdf: 'ngcdf', kisiiContracts: 'contracts', kisiiAudit: 'audit' };
  for (const k of KISII_KEYS) {
    assert.ok(DATA_FILES[k].startsWith('src/data/counties/kisii/'), k);
    for (const key of Object.keys(data[nyamira[k]])) assert.ok(key in data[k], `${k} has ${key}`);
  }
  for (const t of ['budget_line', 'ngcdf_allocation', 'contract', 'audit_finding']) {
    assert.ok(KISII_KEYS.some((k) => TABLE_FILES[t].includes(DATA_FILES[k])), `${t} loads a Kisii file`);
  }
});

test('Kisii files load as Kisii rows only: NG-CDF allocations are Kisii and national, other Kisii tables are still empty', () => {
  const { tables } = buildRows(readSiteData());
  const fromKisii = (r) => String(r.origin_file).startsWith('src/data/counties/kisii/') && !/money|facilities|census/.test(r.origin_file);
  for (const t of ['budget_line', 'ngcdf_project', 'contract', 'audit_finding', 'audit_opinion']) {
    assert.equal(tables[t].filter(fromKisii).length, 0, t);
  }
  const kisiiNg = tables.ngcdf_allocation.filter(fromKisii);
  assert.ok(kisiiNg.length > 0, 'Kisii NG-CDF allocations are loaded');
  for (const r of kisiiNg) assert.equal(r.county_id, 'kisii', r.id);
  assert.ok(tables.ngcdf_allocation.filter((r) => !fromKisii(r)).every((r) => r.county_id === 'nyamira'));
});

function withSyntheticKisii() {
  const data = site();
  data.kisiiWardspend = {
    checked: '2030-01-01', sources: [{ id: 'k-pbb', title: 'Kisii synthetic PBB', url: null, date: '2030-07' }],
    projects: [{ ward: 'bomariba', location: 'Bomariba Ward', fy: '2030/31', name: 'Test dispensary', department: 'Health', amount: 1000000, kind: 'budgeted', status: null, sourceId: 'k-pbb', page: 'p.9 (Table 3)', projectId: 'P-abcdef0' }],
    wardTotals: [], notes: [],
  };
  data.kisiiNgcdf = {
    ...data.kisiiNgcdf, checked: '2030-01-01',
    sources: [{ id: 'k-ng', title: 'Kisii synthetic NG-CDF feed', publisher: 'NG-CDF Board', url: null, date: '2030-01-01', kind: 'official' }],
    allocations: [{ constituency: 'Bonchari', fy: '2030/31', amountKsh: 182982585, sourceId: 'k-ng', page: 'API row FY 2030/2031' }],
  };
  data.kisiiAudit = {
    checked: '2030-01-01', sources: [{ id: 'k-au', title: 'Kisii synthetic audit report', entity: 'County Executive', fy: '2030/31', url: null, date: '2030-03-01' }],
    opinions: [{ entity: 'County Executive', fy: '2030/31', opinion: 'Qualified', sourceId: 'k-au', page: 3 }],
    findings: [{ id: 'exec-203031-ref-1', entity: 'County Executive', fy: '2030/31', section: 'basis', title: 'Voided transactions', amountKsh: 232358841, summary: 'Test.', ward: null, project: null, sourceId: 'k-au', page: 4, statusLater: null }],
  };
  data.kisiiContracts = {
    ...data.kisiiContracts, built: '2030-01-01', sources: { 'k:src': { title: 'Kisii synthetic contracts', publisher: 'PPRA', url: null, date: null } },
    contracts: [{ id: 'C-k000001', group: 'county', national: false, kind: 'contract', title: 'Test road', agency: 'County Government of Kisii', tenderNo: 'KSI/1', contractor: 'Test Ltd', contractorWithheld: false, amount: 5000000, amountLabel: 'Contract sum', amountPrinted: '5000000', awardDate: '2030-02-01', fy: '2030/31', wards: ['bomariba'], constituency: 'Bonchari', location: null, road: null, department: null, source: 'k:src', page: 'row 1', projectIds: [] }],
  };
  return data;
}

test('a synthetic reviewed Kisii batch reaches the civic rows as Kisii rows only, with unique ids and its own sources', () => {
  const { tables } = buildRows(withSyntheticKisii());
  const k = (t) => tables[t].filter((r) => String(r.origin_file).startsWith('src/data/counties/kisii/') && !/money|facilities|census/.test(r.origin_file));
  assert.deepEqual([k('budget_line').length, k('ngcdf_allocation').length, k('contract').length, k('audit_finding').length, k('audit_opinion').length], [1, 1, 1, 1, 1]);
  for (const t of ['budget_line', 'ngcdf_allocation', 'contract', 'audit_finding', 'audit_opinion']) for (const r of k(t)) assert.equal(r.county_id, 'kisii', `${t} ${r.id}`);
  assert.equal(k('ngcdf_allocation')[0].money_stream ?? 'ngcdf', 'ngcdf');
  assert.equal(k('audit_finding')[0].id, 'oag-kisii-exec-203031-ref-1');
  assert.equal(k('budget_line')[0].ward_id, 'bomariba');
  assert.ok(tables.source_document.some((d) => d.id === 'kisii-k-pbb') && tables.source_document.some((d) => d.id === 'ngcdf-kisii-k-ng') && tables.source_document.some((d) => d.id === 'oag-kisii-k-au'));
  // The Nyamira rows are the same as before.
  assert.equal(tables.ngcdf_allocation.filter((r) => r.county_id === 'nyamira').length, buildRows(readSiteData()).tables.ngcdf_allocation.filter((r) => r.county_id === 'nyamira').length);
});

test('the Kisii ward lines export back exactly as the site file reads them', () => {
  const data = withSyntheticKisii();
  const { tables } = buildRows(data);
  assert.deepStrictEqual(exportWardspendProjects(tables, DATA_FILES.kisiiWardspend), data.kisiiWardspend.projects);
});

test('episode sheet for Kisii produces rows from the synthetic batch, labels NG-CDF national, and never mixes counties', () => {
  const { tables } = buildRows(withSyntheticKisii());
  const siteData = withSyntheticKisii();
  const ng = buildEpisodeSheet(tables, { topic: 'ngcdf', county: 'kisii', fy: '2030/31' }, { siteData });
  assert.equal(ng.rows.length, 1);
  assert.equal(ng.rows[0].county, 'Kisii');
  assert.match(ng.rows[0].label, /National money \(NG-CDF\), not county money/);
  const budget = buildEpisodeSheet(tables, { topic: 'budget', ward: 'bomariba', fy: '2030/31' }, { siteData });
  assert.deepEqual(budget.rows.map((r) => [r.county, r.value]), [['Kisii', 1000000]]);
  const audit = buildEpisodeSheet(tables, { topic: 'audit', county: 'kisii', fy: '2030/31' }, { siteData });
  assert.ok(audit.rows.some((r) => /question to ask, not proof of wrongdoing/.test(r.label)));
  const contracts = buildEpisodeSheet(tables, { topic: 'contracts', county: 'kisii', fy: '2030/31' }, { siteData });
  assert.equal(contracts.rows.length, 1);
  // Never sum: a two-county sheet carries the warning and every row names one county.
  const both = buildEpisodeSheet(tables, { topic: 'ngcdf', fy: '2030/31' }, { siteData });
  assert.ok(both.checks.some((c) => c.includes(TWO_COUNTY_WARNING)));
  assert.ok(both.rows.every((r) => ['Kisii', 'Nyamira'].includes(r.county) || r.id.startsWith('warning:')));
  assert.ok(!both.rows.some((r) => /total of/i.test(r.label)), 'no cross-county totals');
});

test('the Kisii NG-CDF sheet has rows, each labelled national money, and never Nyamira rows', () => {
  const { tables } = buildRows(readSiteData());
  const r = buildEpisodeSheet(tables, { topic: 'ngcdf', county: 'kisii' }, { siteData: readSiteData() });
  assert.ok(r.rows.length > 0);
  for (const x of r.rows) assert.match(x.label, /National money \(NG-CDF\), not county money/, x.id);
});
