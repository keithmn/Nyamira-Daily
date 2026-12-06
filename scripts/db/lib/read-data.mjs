// Reads the site's data files that the civic database loads. Paths are relative to the repo root.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');

// key -> data file. Only public civic and geographic data. See SKIPPED_FILES for what is left out.
export const DATA_FILES = {
  register: 'src/data/ward-register.json',
  wards: 'src/data/wards.json',
  geo: 'src/data/geo.json',
  facilities: 'src/data/facilities.json',
  kisiiFacilities: 'src/data/counties/kisii/facilities.json',
  wardPlaces: 'src/data/ward-places.json',
  towns: 'src/data/towns.json',
  roads: 'src/data/roads.json',
  roadConditions: 'src/data/road-conditions.json',
  facilityObservations: 'src/data/facility-observations.json',
  money: 'src/data/money.json',
  kisiiMoney: 'src/data/counties/kisii/money.json',
  budgetSectors: 'src/data/budget-sectors.json',
  wardspend: 'src/data/wardspend.json',
  kisiiWardspend: 'src/data/counties/kisii/wardspend.json',
  ngcdf: 'src/data/ngcdf.json',
  kisiiNgcdf: 'src/data/counties/kisii/ngcdf.json',
  contracts: 'src/data/contracts.json',
  kisiiContracts: 'src/data/counties/kisii/contracts.json',
  audit: 'src/data/audit.json',
  kisiiAudit: 'src/data/counties/kisii/audit.json',
  // Migration 0009: assembly records and statistics.
  assembly: 'src/data/assembly.json',
  livingAssembly: 'src/data/living/assembly.json',
  census: 'src/data/census.json',
  kisiiCensus: 'src/data/counties/kisii/census.json',
  censusSocial: 'src/data/census-social.json',
  sublocations: 'src/data/sublocations.json',
  schools: 'src/data/schools.json',
  health: 'src/data/health.json',
};

// Files deliberately not loaded, with the reason printed by the loader.
export const SKIPPED_FILES = [
  ['src/data/leaders.json, src/data/counties/kisii/leaders.json', 'Public office holders. The site publishes them (Government, offices), but this schema has no people table and the files carry contested notes; left for a later, reviewed round.'],
  ['src/data/people-tree.json', 'Cultural people tree; governed by the knowledge council and consent rules. Never loaded to a hosted database.'],
  ['src/data/assembly.json committees and petitionsMotions', 'Committee chairs and motions name people; only acts, bills and sittings are loaded (names after an honorific are withheld).'],
  ['src/data/census*.json censusUnitsWithSameName', 'Administrative units that share a ward name, not ward figures; the file says never to publish them as ward population.'],
  ['src/data/sublocations.json subCountyTotals, divisionTotals, locationTotals', 'Sums used to check the sub-location rows; the printed sub-county figures are loaded from census.json.'],
  ['src/data/wardspend.json wardTotals', 'Sums of ward lines, recomputable from budget_line; storing them would invite double counting.'],
  ['src/data/budget-sectors.json wageBill and economicClassification_T10', 'Derived totals and a second classification of the same money; kept in the file, not loaded as lines.'],
  ['src/data/living/* (except living/assembly.json)', 'Empty, or counters for the language programme; photos and events come only through reviewed observations.'],
  ['NGAAF', 'No NGAAF data in the repo yet; the ngaaf_line table is created empty.'],
];

export function readJson(rel, root = repoRoot) {
  return JSON.parse(fs.readFileSync(path.join(root, rel), 'utf8'));
}

export function readSiteData(root = repoRoot) {
  const out = {};
  for (const [key, rel] of Object.entries(DATA_FILES)) out[key] = readJson(rel, root);
  return out;
}
