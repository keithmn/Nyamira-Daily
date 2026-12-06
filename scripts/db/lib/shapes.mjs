// Pure export: database rows -> the JSON shapes the site reads from src/data. The inverse of
// buildRows for the files listed in EXPORTS. Rows may come straight from buildRows or back from
// Postgres (to_jsonb), so numbers that Postgres returns as strings are converted here.
import { DATA_FILES } from './read-data.mjs';
import { evidenceFromStatus, kesBack, kesToMillion, MEASURE_TO_MONEY_KEY } from './map.mjs';

const F = DATA_FILES;
const num = (v) => (v === null || v === undefined ? null : Number(v));
const byOrder = (a, b) => (num(a.source_order) ?? 0) - (num(b.source_order) ?? 0) || String(a.id).localeCompare(String(b.id));

function index(rows) {
  return new Map(rows.map((r) => [r.id, r]));
}

/** Coordinates only for exact, non-sensitive rows, whatever the row carries. */
function publicCoordinates(p) {
  if (p.location_precision !== 'exact' || p.is_sensitive || p.lon === null || p.lon === undefined) return null;
  return { lat: num(p.lat), lon: num(p.lon) };
}

export function exportWards(tables) {
  return tables.ward
    .filter((w) => w.attributes?.civic_order !== undefined)
    .sort((a, b) => a.attributes.civic_order - b.attributes.civic_order)
    .map((w) => {
      const a = w.attributes;
      const val = { slug: w.id, name: a.civic_name ?? w.name, county: w.county_id, subCounty: w.sub_county, ...(a.civic_extra ?? {}) };
      return Object.fromEntries(a.civic_keys.map((k) => [k, val[k]]));
    });
}

export function exportRegisterWards(tables) {
  const consts = index(tables.constituency);
  return [...tables.ward].sort(byOrder).map((w) => {
    const val = {
      slug: w.id, name: w.name, county: w.county_id, constituency: consts.get(w.constituency_id)?.name ?? null,
      iebcWardCode: w.iebc_ward_code, iebcConstituencyCode: w.constituency_id, registeredVoters2022: num(w.registered_voters_2022),
      boundaryName: w.boundary_name,
    };
    return Object.fromEntries(w.attributes.register_keys.map((k) => [k, k in val ? val[k] : w.attributes[k]]));
  });
}

export function exportFacilities(tables, originFile) {
  const docs = index(tables.source_document);
  return tables.place
    .filter((p) => p.dataset === 'facility' && p.origin_file === originFile)
    .sort(byOrder)
    .map((p) => ({
      id: p.id, ward: p.ward_id, name: p.name, category: p.category, subtype: p.subtype, level: p.level, owner: p.owner,
      source: docs.get(p.source_document_id)?.title ?? null, sourceRef: p.source_ref, coordinates: publicCoordinates(p),
      evidence: evidenceFromStatus(p.verification_status), evidenceNote: p.verification_note, ...(p.attributes?.extra ?? {}),
    }));
}

export function exportWardPlaces(tables) {
  const docs = index(tables.source_document);
  return tables.place
    .filter((p) => p.dataset === 'ward_place')
    .sort(byOrder)
    .map((p) => {
      const val = { id: p.id, name: p.name, type: p.category, source: docs.get(p.source_document_id)?.title ?? null, ward: p.ward_id };
      return Object.fromEntries(p.attributes.keys.map((k) => [k, val[k]]));
    });
}

export function exportTowns(tables) {
  return tables.place
    .filter((p) => p.dataset === 'town')
    .sort(byOrder)
    .map((p) => {
      const c = publicCoordinates(p);
      const val = { name: p.name, kind: p.category, ward: p.ward_id, lon: c?.lon ?? null, lat: c?.lat ?? null, osm: p.source_ref, ...(p.attributes?.extra ?? {}) };
      return Object.fromEntries(p.attributes.keys.map((k) => [k, val[k]]));
    });
}

export function exportWardspendProjects(tables, originFile = F.wardspend) {
  const docs = index(tables.source_document);
  return tables.budget_line
    .filter((b) => b.origin_file === originFile)
    .sort(byOrder)
    .map((b) => {
      const val = {
        ward: b.ward_id, fy: b.financial_year ?? b.period_text, name: b.item, department: b.department,
        amount: kesBack(b.amount_kes, b.amount_recorded), kind: b.measure,
        sourceId: docs.get(b.source_document_id)?.attributes?.file_source_id ?? null, page: b.source_page, projectId: b.project_ref,
        ...(b.attributes?.extra ?? {}),
      };
      return Object.fromEntries(b.attributes.keys.map((k) => [k, val[k]]));
    });
}

/** Controller of Budget county totals (money.json years for Nyamira, counties/kisii/money.json for Kisii). */
export function exportCountyYears(tables, originFile) {
  const docs = index(tables.source_document);
  const years = new Map();
  for (const b of [...tables.budget_line].filter((r) => r.origin_file === originFile).sort(byOrder)) {
    const order = num(b.source_order);
    if (!years.has(order)) years.set(order, { rows: [], first: b });
    years.get(order).rows.push(b);
  }
  return [...years.entries()].sort((a, b) => a[0] - b[0]).map(([, { rows, first }]) => {
    const a = first.attributes;
    const doc = docs.get(first.source_document_id);
    const money = Object.fromEntries(rows.map((r) => [MEASURE_TO_MONEY_KEY[r.measure], kesToMillion(r.amount_kes)]));
    const val = { fy: first.financial_year, src: doc?.url ?? null, page: first.source_page, source: doc?.title ?? null, sha256: doc?.sha256 ?? null, ...a.year, ...money };
    return Object.fromEntries(a.year_keys.map((k) => [k, val[k]]));
  });
}

// Data file -> how to rebuild it. `part` names the array inside the file; the rest of the file is
// kept from the current copy in the repo.
export const EXPORTS = [
  { file: F.wards, build: exportWards },
  { file: F.register, part: 'wards', build: exportRegisterWards },
  { file: F.facilities, build: (t) => exportFacilities(t, F.facilities) },
  { file: F.kisiiFacilities, build: (t) => exportFacilities(t, F.kisiiFacilities) },
  { file: F.wardPlaces, build: exportWardPlaces },
  { file: F.towns, part: 'places', build: exportTowns },
  { file: F.wardspend, part: 'projects', build: exportWardspendProjects },
  { file: F.kisiiWardspend, part: 'projects', build: (t) => exportWardspendProjects(t, F.kisiiWardspend) },
  { file: F.money, part: 'years', build: (t) => exportCountyYears(t, F.money) },
  { file: F.kisiiMoney, build: (t) => exportCountyYears(t, F.kisiiMoney) },
];

/** Returns [{ file, part, value }] for every export. */
export function exportShapes(tables) {
  return EXPORTS.map((e) => ({ file: e.file, part: e.part ?? null, value: e.build(tables) }));
}
