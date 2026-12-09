// Pure mapping from the site's data files to civic database rows (db/migrations). No I/O, no
// database: buildRows(data) returns { tables, warnings }. Every row records where it came from
// (origin_file, source_order, source_document_id, source_page) and a verification_status.
// Values are copied, never estimated; a figure the file does not give stays NULL.
import { createHash } from 'node:crypto';
import { DATA_FILES } from './read-data.mjs';
import { buildAssemblyRows, buildStatisticRows } from './map-records.mjs';

// ---------------------------------------------------------------------------------------------
// Verification levels

export const VERIFICATION = ['UNVERIFIED', 'OFFICIAL_RECORD', 'AUDIT_FINDING', 'GROUND_VERIFIED', 'ELDER_OR_ACADEMIC_VERIFIED'];

// Site evidence label (src/components/EvidenceLabel.astro) -> platform verification level.
export const EVIDENCE_TO_STATUS = {
  verified: 'GROUND_VERIFIED',
  audit: 'AUDIT_FINDING',
  official: 'OFFICIAL_RECORD',
  unverified: 'UNVERIFIED',
};
export const STATUS_TO_EVIDENCE = Object.fromEntries(Object.entries(EVIDENCE_TO_STATUS).map(([k, v]) => [v, k]));

export function statusFromEvidence(label, where = '') {
  const s = EVIDENCE_TO_STATUS[label];
  if (!s) throw new Error(`Unknown evidence label ${JSON.stringify(label)}${where ? ` at ${where}` : ''}`);
  return s;
}

export function evidenceFromStatus(status) {
  const e = STATUS_TO_EVIDENCE[status];
  if (!e) throw new Error(`Verification level ${status} has no site evidence label`);
  return e;
}

// ---------------------------------------------------------------------------------------------
// Location precision. Categories treated as sensitive cultural locations: ward-level only in
// every public table and export. None are in the site data today; the rule is here so that a
// later dataset cannot slip exact points in.

export const SENSITIVE_CATEGORIES = new Set(['sacred site', 'shrine', 'cultural site', 'heritage site', 'burial site', 'grave', 'ritual site', 'cave',
  // Platform brief, Part B rule 4: medicinal plant habitats and elders' homes are ward-level only too.
  'medicinal plant habitat', "elders' home", 'elder home']);

export function isSensitiveCategory(category, subtype) {
  return [category, subtype].some((v) => v && SENSITIVE_CATEGORIES.has(String(v).trim().toLowerCase()));
}

/** Returns { lon, lat, location_precision, is_sensitive, dropped } for a place. */
export function placeLocation({ lon, lat, category, subtype, withheld = false }) {
  const sensitive = isSensitiveCategory(category, subtype);
  const has = typeof lon === 'number' && typeof lat === 'number';
  if (withheld) return { lon: null, lat: null, location_precision: 'withheld', is_sensitive: sensitive, dropped: has };
  if (sensitive) return { lon: null, lat: null, location_precision: 'ward_only', is_sensitive: true, dropped: has };
  if (has) return { lon, lat, location_precision: 'exact', is_sensitive: false, dropped: false };
  return { lon: null, lat: null, location_precision: 'ward_only', is_sensitive: false, dropped: false };
}

// ---------------------------------------------------------------------------------------------
// Money: integer shillings.

/** A shilling amount from the data file -> { amount_kes, amount_recorded }. Cents are kept in amount_recorded. */
export function kes(value) {
  if (value === null || value === undefined) return { amount_kes: null, amount_recorded: null };
  if (typeof value !== 'number' || !Number.isFinite(value)) throw new Error(`Not an amount: ${JSON.stringify(value)}`);
  if (Number.isInteger(value)) return { amount_kes: value, amount_recorded: null };
  const rounded = Math.sign(value) * Math.round(Math.abs(value));
  const text = String(value);
  const decimals = text.includes('.') ? text.split('.')[1].length : 0;
  if (decimals > 2) throw new Error(`Amount ${text} has more than two decimal places`);
  return { amount_kes: rounded, amount_recorded: text };
}

/** Back from a row (amount_kes and amount_recorded may come back as strings from Postgres). */
export function kesBack(amount_kes, amount_recorded) {
  if (amount_recorded !== null && amount_recorded !== undefined) return Number(amount_recorded);
  if (amount_kes === null || amount_kes === undefined) return null;
  return Number(amount_kes);
}

/** KSh million (as Controller of Budget tables print them) -> integer shillings. */
export function millionToKes(value) {
  if (value === null || value === undefined) return null;
  if (typeof value !== 'number' || !Number.isFinite(value)) throw new Error(`Not an amount: ${JSON.stringify(value)}`);
  const shillings = Math.round(value * 1e6);
  if (Math.abs(value * 1e6 - shillings) > 1e-3) throw new Error(`KSh ${value} million is not a whole number of shillings`);
  return shillings;
}

export function kesToMillion(amount_kes) {
  if (amount_kes === null || amount_kes === undefined) return null;
  return Number(amount_kes) / 1e6;
}

// ---------------------------------------------------------------------------------------------
// Ids and helpers

export function slugify(s) {
  return String(s).toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

function canonical(v) {
  if (Array.isArray(v)) return `[${v.map(canonical).join(',')}]`;
  if (v && typeof v === 'object') return `{${Object.keys(v).sort().map((k) => `${JSON.stringify(k)}:${canonical(v[k])}`).join(',')}}`;
  return JSON.stringify(v);
}

/** Content hash id, for records the files give no id. Identical duplicates get -2, -3 ... in file order. */
export function makeIdFactory() {
  const seen = new Map();
  return (prefix, obj) => {
    const base = `${prefix}${createHash('sha1').update(canonical(obj)).digest('hex').slice(0, 12)}`;
    const n = (seen.get(base) ?? 0) + 1;
    seen.set(base, n);
    return n === 1 ? base : `${base}-${n}`;
  };
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
export const isoDateOrNull = (v) => (typeof v === 'string' && ISO_DATE.test(v) ? v : null);

const FY = /^\d{4}\/\d{2}$/;

function pick(obj, keys) {
  const out = {};
  for (const k of keys) if (k in obj) out[k] = obj[k];
  return out;
}

function omit(obj, keys) {
  const drop = new Set(keys);
  const out = {};
  for (const [k, v] of Object.entries(obj)) if (!drop.has(k)) out[k] = v;
  return out;
}

/** The provenance column set every table carries. */
export function provenance({ origin_file, source_order = null, source_document_id = null, source_page = null, source_ref = null, retrieved_on = null, verification_status = 'UNVERIFIED', verification_note = null, attributes = {} }) {
  if (!VERIFICATION.includes(verification_status)) throw new Error(`Bad verification_status ${verification_status}`);
  return {
    source_document_id,
    source_page: source_page === null || source_page === undefined ? null : String(source_page),
    source_ref,
    retrieved_on: isoDateOrNull(retrieved_on),
    entered_by: null,
    reviewed_by: null,
    origin_file,
    source_order,
    verification_status,
    verification_note,
    attributes,
  };
}

// ---------------------------------------------------------------------------------------------
// Ward geometry: geo.json holds simplified SVG paths in a linear projection (scripts/build-geo.py:
// x = (lon - minx) * k * sc, y = (maxy - lat) * sc). Invert it to longitude and latitude.

export function svgPathToWkt(d, proj) {
  const rings = [];
  let ring = null;
  const re = /([MLZ])\s*(?:(-?\d+(?:\.\d+)?)[ ,]\s*(-?\d+(?:\.\d+)?))?/gi;
  for (const m of d.matchAll(re)) {
    const cmd = m[1].toUpperCase();
    if (cmd === 'Z') {
      if (ring) { rings.push(ring); ring = null; }
      continue;
    }
    const x = Number(m[2]);
    const y = Number(m[3]);
    const lon = proj.minx + x / (proj.k * proj.sc);
    const lat = proj.maxy - y / proj.sc;
    const pt = [Number(lon.toFixed(6)), Number(lat.toFixed(6))];
    if (cmd === 'M') {
      if (ring) rings.push(ring);
      ring = [pt];
    } else ring.push(pt);
  }
  if (ring) rings.push(ring);
  const polys = rings
    .filter((r) => r.length >= 3)
    .map((r) => {
      const first = r[0];
      const last = r[r.length - 1];
      const closed = first[0] === last[0] && first[1] === last[1] ? r : [...r, first];
      return `((${closed.map((p) => `${p[0]} ${p[1]}`).join(', ')}))`;
    });
  return polys.length ? `MULTIPOLYGON(${polys.join(', ')})` : null;
}

// ---------------------------------------------------------------------------------------------
// Source documents

function docRegistry() {
  const docs = new Map();
  return {
    docs,
    add(doc) {
      const prev = docs.get(doc.id);
      if (!prev) {
        docs.set(doc.id, doc);
        return doc.id;
      }
      // Merge: keep what is already there, fill gaps from the new record.
      for (const [k, v] of Object.entries(doc)) {
        if ((prev[k] === null || prev[k] === undefined) && v !== null && v !== undefined) prev[k] = v;
      }
      if (doc.titleGiven && !prev.titleGiven) { prev.title = doc.title; prev.titleGiven = true; }
      return doc.id;
    },
  };
}

function docRow(d, order) {
  return {
    id: d.id,
    title: d.title,
    issuer: d.issuer ?? null,
    published_on: isoDateOrNull(d.date),
    date_text: d.date && !isoDateOrNull(d.date) ? String(d.date) : null,
    url: d.url ?? null,
    page_refs: d.page_refs ?? null,
    sha256: d.sha256 ?? null,
    kind: d.kind ?? null,
    ...provenance({
      origin_file: d.origin_file,
      source_order: order,
      verification_status: d.kind === 'media' || d.kind === 'listing' ? 'UNVERIFIED' : 'OFFICIAL_RECORD',
      attributes: d.attributes ?? {},
    }),
  };
}

// ---------------------------------------------------------------------------------------------
// Main

const MONEY_MEASURES = {
  budget: 'total_budget',
  spent: 'total_expenditure',
  dev: 'development_expenditure',
  rec: 'recurrent_expenditure',
  osrTarget: 'own_source_revenue_target',
  osr: 'own_source_revenue',
  eqShare: 'equitable_share',
  eqAllocated: 'equitable_share_allocated',
  eqReceived: 'equitable_share_received',
  pending: 'pending_bills',
};
export const MEASURE_TO_MONEY_KEY = Object.fromEntries(Object.entries(MONEY_MEASURES).map(([k, v]) => [v, k]));

const SECTOR_MEASURES = ['compensation', 'operations', 'recurrent', 'development', 'total'];

export const TABLE_ORDER = [
  'source_document', 'county', 'constituency', 'ward', 'place', 'road',
  'budget_line', 'ngcdf_allocation', 'ngcdf_project', 'ngaaf_line', 'contract',
  'audit_opinion', 'audit_finding', 'observation', 'road_condition_observation',
  'assembly_record', 'statistic',
];

// Data files each table is loaded from. A load removes rows from these files that are no longer
// in them; rows from any other origin (for example, entered by hand later) are left alone.
const D = DATA_FILES;
export const TABLE_FILES = {
  source_document: Object.values(D),
  county: [D.register], constituency: [D.register], ward: [D.register],
  place: [D.facilities, D.kisiiFacilities, D.wardPlaces, D.towns],
  road: [D.roads],
  budget_line: [D.money, D.kisiiMoney, D.budgetSectors, D.wardspend, D.kisiiWardspend],
  ngcdf_allocation: [D.ngcdf, D.kisiiNgcdf], ngcdf_project: [D.ngcdf, D.kisiiNgcdf], ngaaf_line: [],
  contract: [D.contracts, D.kisiiContracts],
  audit_opinion: [D.audit, D.kisiiAudit, D.ngcdf, D.kisiiNgcdf], audit_finding: [D.audit, D.kisiiAudit, D.ngcdf, D.kisiiNgcdf],
  observation: [D.facilityObservations], road_condition_observation: [D.roadConditions],
  assembly_record: [D.assembly, D.livingAssembly],
  statistic: [D.census, D.kisiiCensus, D.censusSocial, D.sublocations, D.schools, D.health],
};

export function buildRows(data) {
  const warnings = [];
  const reg = docRegistry();
  const tables = Object.fromEntries(TABLE_ORDER.map((t) => [t, []]));
  const F = DATA_FILES;

  // --- admin areas -------------------------------------------------------------------------
  const register = data.register;
  const iebcDoc = reg.add({
    id: 'iebc-rov-per-caw-2022', title: register.source.title, titleGiven: true, issuer: register.source.publisher,
    url: register.source.url, sha256: register.source.sha256, kind: 'official', origin_file: F.register,
    attributes: pick(register.source, ['checked', 'note']),
  });
  const boundaryDoc = reg.add({
    id: 'geoboundaries-ken-adm3', title: register.boundarySource, titleGiven: true, issuer: 'geoBoundaries',
    kind: 'boundary', origin_file: F.register, attributes: { geo_json_source: data.geo.source },
  });
  const regStatus = statusFromEvidence(register.source.label, 'ward-register source');

  let order = 0;
  for (const [id, c] of Object.entries(register.counties)) {
    tables.county.push({
      id, name: c.name, iebc_code: c.iebcCode, registered_voters_2022: c.registeredVoters2022 ?? null, geom_wkt: null,
      ...provenance({ origin_file: F.register, source_order: order++, source_document_id: iebcDoc, verification_status: regStatus, attributes: omit(c, ['name', 'iebcCode', 'registeredVoters2022']) }),
    });
  }
  const constByName = new Map();
  order = 0;
  for (const c of register.constituencies) {
    constByName.set(`${c.county}|${c.name}`, c.code);
    constByName.set(`${c.county}|${slugify(c.name)}`, c.code);
    tables.constituency.push({
      id: c.code, county_id: c.county, name: c.name, registered_voters_2022: c.registeredVoters2022 ?? null,
      ...provenance({ origin_file: F.register, source_order: order++, source_document_id: iebcDoc, verification_status: regStatus, attributes: omit(c, ['code', 'county', 'name', 'registeredVoters2022']) }),
    });
  }
  const civic = new Map(data.wards.map((w, i) => [w.slug, { w, i }]));
  const wardCounty = new Map();
  order = 0;
  for (const w of register.wards) {
    wardCounty.set(w.slug, w.county);
    const g = data.geo.wards[w.slug];
    const wkt = g ? svgPathToWkt(g.d, data.geo.proj) : null;
    if (!wkt) warnings.push(`ward ${w.slug}: no outline in geo.json`);
    const cv = civic.get(w.slug);
    const attributes = omit(w, ['slug', 'name', 'county', 'constituency', 'iebcWardCode', 'iebcConstituencyCode', 'registeredVoters2022', 'boundaryName']);
    attributes.register_keys = Object.keys(w);
    if (cv) {
      attributes.civic_order = cv.i;
      attributes.civic_keys = Object.keys(cv.w);
      const extra = omit(cv.w, ['slug', 'name', 'county', 'subCounty']);
      if (Object.keys(extra).length) attributes.civic_extra = extra;
      if (cv.w.name !== w.name) attributes.civic_name = cv.w.name;
      if (cv.w.county !== w.county) throw new Error(`wards.json ${w.slug} county ${cv.w.county} differs from the register (${w.county})`);
    }
    tables.ward.push({
      id: w.slug, county_id: w.county, constituency_id: w.iebcConstituencyCode, name: w.name, iebc_ward_code: w.iebcWardCode,
      boundary_name: w.boundaryName ?? null, sub_county: cv ? cv.w.subCounty ?? null : null, registered_voters_2022: w.registeredVoters2022 ?? null,
      geom_wkt: wkt, geom_source_document_id: wkt ? boundaryDoc : null,
      ...provenance({ origin_file: F.register, source_order: order++, source_document_id: iebcDoc, verification_status: regStatus, attributes }),
    });
  }
  for (const w of data.wards) if (!wardCounty.has(w.slug)) throw new Error(`wards.json ${w.slug} is not in the ward register`);
  const wardOk = (slug, where) => {
    if (slug === null || slug === undefined) return null;
    if (!wardCounty.has(slug)) throw new Error(`${where}: unknown ward ${slug}`);
    return slug;
  };

  // --- places --------------------------------------------------------------------------------
  const listingDoc = (source, file) => reg.add({ id: `listing-${slugify(source)}`, title: source, titleGiven: true, kind: 'listing', origin_file: file });
  let dropped = 0;
  const addFacilities = (list, file, county) => {
    list.forEach((f, i) => {
      const loc = placeLocation({ lon: f.coordinates?.lon, lat: f.coordinates?.lat, category: f.category, subtype: f.subtype });
      if (loc.dropped) dropped++;
      const extra = omit(f, ['id', 'ward', 'name', 'category', 'subtype', 'level', 'owner', 'source', 'sourceRef', 'coordinates', 'evidence', 'evidenceNote']);
      tables.place.push({
        id: f.id, dataset: 'facility', county_id: f.ward ? wardCounty.get(f.ward) : county, ward_id: wardOk(f.ward, `${file} ${f.id}`),
        name: f.name, category: f.category, subtype: f.subtype ?? null, level: f.level ?? null, owner: f.owner ?? null,
        lon: loc.lon, lat: loc.lat, location_precision: loc.location_precision, is_sensitive: loc.is_sensitive,
        ...provenance({
          origin_file: file, source_order: i, source_document_id: listingDoc(f.source, file), source_ref: f.sourceRef ?? null,
          verification_status: statusFromEvidence(f.evidence, `${file} ${f.id}`), verification_note: f.evidenceNote ?? null,
          attributes: Object.keys(extra).length ? { extra } : {},
        }),
      });
    });
  };
  addFacilities(data.facilities, F.facilities, 'nyamira');
  addFacilities(data.kisiiFacilities, F.kisiiFacilities, 'kisii');

  data.wardPlaces.forEach((p, i) => {
    const loc = placeLocation({ category: p.type });
    tables.place.push({
      id: p.id, dataset: 'ward_place', county_id: wardCounty.get(p.ward) ?? 'nyamira', ward_id: wardOk(p.ward, `${F.wardPlaces} ${p.id}`),
      name: p.name, category: p.type, subtype: null, level: null, owner: null,
      lon: loc.lon, lat: loc.lat, location_precision: loc.location_precision, is_sensitive: loc.is_sensitive,
      // The site shows these discovery listings as unverified (same basis as Google Maps facilities).
      ...provenance({ origin_file: F.wardPlaces, source_order: i, source_document_id: listingDoc(p.source, F.wardPlaces), verification_status: 'UNVERIFIED', attributes: { keys: Object.keys(p) } }),
    });
  });

  const townsDoc = reg.add({ id: 'towns-osm-hot', title: data.towns.source, titleGiven: true, issuer: 'OpenStreetMap contributors', kind: 'listing', origin_file: F.towns, attributes: pick(data.towns, ['note']) });
  const townStatus = statusFromEvidence(data.towns.evidence, 'towns.json');
  data.towns.places.forEach((t, i) => {
    const loc = placeLocation({ lon: t.lon, lat: t.lat, category: t.kind });
    if (loc.dropped) dropped++;
    tables.place.push({
      id: `osm-${t.osm.replace('/', '-')}`, dataset: 'town', county_id: wardCounty.get(t.ward) ?? 'nyamira', ward_id: wardOk(t.ward, `${F.towns} ${t.name}`),
      name: t.name, category: t.kind, subtype: null, level: null, owner: null,
      lon: loc.lon, lat: loc.lat, location_precision: loc.location_precision, is_sensitive: loc.is_sensitive,
      ...provenance({
        origin_file: F.towns, source_order: i, source_document_id: townsDoc, source_ref: t.osm, retrieved_on: data.towns.checked,
        verification_status: townStatus, attributes: { keys: Object.keys(t), extra: omit(t, ['name', 'kind', 'ward', 'lon', 'lat', 'osm']) },
      }),
    });
  });
  if (dropped) warnings.push(`${dropped} sensitive place(s): exact coordinates not loaded (restricted store only)`);

  // --- roads ---------------------------------------------------------------------------------
  data.roads.roads.forEach((r, i) => {
    const county = r.wards?.length ? wardCounty.get(r.wards[0]) : r.id.startsWith('KSI-') ? 'kisii' : 'nyamira';
    for (const w of r.wards ?? []) wardOk(w, `${F.roads} ${r.id}`);
    tables.road.push({
      id: r.id, key: r.key, county_id: county, name: r.name, subtype: r.subtype ?? null, classification: null,
      length_km: r.lengthKm ?? null, confirmed_group: Boolean(r.confirmedGroup), ward_ids: r.wards ?? [],
      project_refs: r.projectIds ?? [], audit_refs: r.auditIds ?? [], geom_wkt: null,
      // The site labels roads built from county records as official claims (src/lib/places.js).
      ...provenance({ origin_file: F.roads, source_order: i, source_ref: 'data-src/road-identities.json', verification_status: 'OFFICIAL_RECORD', attributes: { keys: Object.keys(r) } }),
    });
  });

  // --- budget lines: Controller of Budget county totals (both counties) ---------------------
  const addCob = (years, county, file) => {
    years.forEach((y, i) => {
      if (!FY.test(y.fy)) throw new Error(`${file}: bad financial year ${y.fy}`);
      // One document per year for both counties when the URL matches; otherwise a per-county record.
      let id = `cob-bir-${y.fy.replace('/', '-')}`;
      const seen = reg.docs.get(id);
      if (seen && y.src && seen.url && seen.url !== y.src) id = `${id}-${county}`;
      const docId = reg.add({
        id,
        title: y.source ?? `Controller of Budget, County Governments Budget Implementation Review Report FY ${y.fy}`,
        titleGiven: Boolean(y.source), issuer: 'Controller of Budget', url: y.src ?? null, sha256: y.sha256 ?? null, kind: 'official', origin_file: file,
      });
      const yearAttrs = omit(y, ['fy', 'src', 'page', 'source', 'sha256', ...Object.keys(MONEY_MEASURES)]);
      for (const [key, measure] of Object.entries(MONEY_MEASURES)) {
        if (!(key in y)) continue;
        tables.budget_line.push({
          id: `cob-${county}-${y.fy.replace('/', '-')}-${measure}`, county_id: county, ward_id: null, financial_year: y.fy, period_text: null,
          department: null, programme: null, item: 'County Government (Executive and Assembly)', measure, stage: 'reported by Controller of Budget',
          amount_kes: millionToKes(y[key]), amount_recorded: null, project_ref: null,
          ...provenance({
            origin_file: file, source_order: i, source_document_id: docId, source_page: y.page ?? null,
            verification_status: 'OFFICIAL_RECORD', attributes: { unit_as_published: 'KSh million', year_keys: Object.keys(y), year: yearAttrs },
          }),
        });
      }
    });
  };
  addCob(data.money.years, 'nyamira', F.money);
  addCob(data.kisiiMoney, 'kisii', F.kisiiMoney);

  // --- budget lines: departmental Programme Based Budget (Nyamira 2025/26) -------------------
  const bs = data.budgetSectors;
  const bsDoc = reg.add({
    id: 'nyamira-pbb-2025-26', title: bs.source.title, titleGiven: true, issuer: 'County Government of Nyamira', url: bs.source.url,
    page_refs: [bs.source.table, bs.source.pages].filter(Boolean).join(' | '), kind: 'official', origin_file: F.budgetSectors,
  });
  bs.departments.forEach((d, i) => {
    for (const m of SECTOR_MEASURES) {
      if (!(m in d)) continue;
      tables.budget_line.push({
        id: `pbb-nyamira-2025-26-${d.vote ?? slugify(d.name)}-${m}`, county_id: 'nyamira', ward_id: null, financial_year: bs.fy, period_text: null,
        department: d.name, programme: null, item: null, measure: m, stage: bs.stage, ...kes(d[m]), project_ref: null,
        ...provenance({
          origin_file: F.budgetSectors, source_order: i, source_document_id: bsDoc, source_page: d.page?.[m] ?? null, retrieved_on: bs.checked,
          verification_status: 'OFFICIAL_RECORD',
          attributes: { definition: bs.definitions?.[m] ?? null, ...pick(d, ['short', 'vote', `${m}Detail`, `${m}Note`, 'note']) },
        }),
      });
    }
  });
  for (const m of SECTOR_MEASURES) {
    if (!(m in bs.countyTotal)) continue;
    tables.budget_line.push({
      id: `pbb-nyamira-2025-26-total-${m}`, county_id: 'nyamira', ward_id: null, financial_year: bs.fy, period_text: null,
      department: null, programme: null, item: 'County total', measure: m, stage: bs.stage, ...kes(bs.countyTotal[m]), project_ref: null,
      ...provenance({ origin_file: F.budgetSectors, source_order: bs.departments.length, source_document_id: bsDoc, source_page: bs.countyTotal.page ?? null, retrieved_on: bs.checked, verification_status: 'OFFICIAL_RECORD', attributes: { definition: bs.definitions?.[m] ?? null } }),
    });
  }

  // --- budget lines: ward projects (wardspend.json) -----------------------------------------
  const wsId = makeIdFactory();
  for (const { county, ws, file } of [{ county: 'nyamira', ws: data.wardspend, file: F.wardspend }, { county: 'kisii', ws: data.kisiiWardspend, file: F.kisiiWardspend }]) {
    const wsDocs = new Map();
    for (const s of ws.sources) wsDocs.set(s.id, reg.add({ id: `${county}-${s.id}`, title: s.title, titleGiven: true, url: s.url ?? null, date: s.date ?? null, kind: 'official', origin_file: file, attributes: { file_source_id: s.id, ...omit(s, ['id', 'title', 'url', 'date']) } }));
    ws.projects.forEach((p, i) => {
      const doc = wsDocs.get(p.sourceId);
      if (!doc) throw new Error(`${file}: unknown sourceId ${p.sourceId}`);
      tables.budget_line.push({
        id: wsId('ws-', p), county_id: p.ward ? wardCounty.get(p.ward) : county, ward_id: wardOk(p.ward, `${file} project ${i}`),
        financial_year: FY.test(p.fy) ? p.fy : null, period_text: FY.test(p.fy) ? null : p.fy,
        department: p.department ?? null, programme: null, item: p.name, measure: p.kind, stage: null,
        ...kes(p.amount), project_ref: p.projectId ?? null,
        // The site labels ward budget lines as official claims (src/lib/ward.js).
        ...provenance({
          origin_file: file, source_order: i, source_document_id: doc, source_page: p.page ?? null, retrieved_on: ws.checked,
          verification_status: 'OFFICIAL_RECORD', attributes: { keys: Object.keys(p), extra: omit(p, ['ward', 'fy', 'name', 'department', 'amount', 'kind', 'sourceId', 'page', 'projectId']) },
        }),
      });
    });
  }

  // --- NG-CDF (national money, kept apart) ---------------------------------------------------
  const constId = (county, name, where) => {
    const id = constByName.get(`${county}|${name}`) ?? constByName.get(`${county}|${slugify(name)}`);
    if (!id) throw new Error(`${where}: unknown constituency ${name}`);
    return id;
  };
  const ngId = makeIdFactory();
  for (const { county, ng, file } of [{ county: 'nyamira', ng: data.ngcdf, file: F.ngcdf }, { county: 'kisii', ng: data.kisiiNgcdf, file: F.kisiiNgcdf }]) {
    const ngDocs = new Map();
    for (const s of ng.sources) {
      ngDocs.set(s.id, { id: reg.add({ id: `${county === 'kisii' ? 'ngcdf-kisii-' : 'ngcdf-'}${s.id}`, title: s.title, titleGiven: true, issuer: s.publisher ?? null, url: s.url ?? null, date: s.date ?? null, kind: s.kind ?? null, origin_file: file, attributes: pick(s, ['note']) }), kind: s.kind });
    }
    const ngStatus = (sourceId, where) => {
      const d = ngDocs.get(sourceId);
      if (!d) throw new Error(`${where}: unknown NG-CDF sourceId ${sourceId}`);
      return { doc: d.id, status: d.kind === 'official' ? 'OFFICIAL_RECORD' : 'UNVERIFIED' };
    };
    ng.allocations.forEach((a, i) => {
      const s = ngStatus(a.sourceId, `${file} allocation ${i}`);
      tables.ngcdf_allocation.push({
        id: ngId('ngcdf-alloc-', a), county_id: county, constituency_id: constId(county, a.constituency, F.ngcdf), financial_year: a.fy,
        kind: 'allocation', category: null, ...kes(a.amountKsh),
        ...provenance({ origin_file: file, source_order: i, source_document_id: s.doc, source_page: a.page ?? null, retrieved_on: ng.checked, verification_status: s.status, attributes: omit(a, ['constituency', 'fy', 'amountKsh', 'sourceId', 'page']) }),
      });
    });
    ng.bursaries.forEach((b, i) => {
      const s = ngStatus(b.sourceId, `${file} bursary ${i}`);
      tables.ngcdf_allocation.push({
        id: ngId('ngcdf-bursary-', b), county_id: county, constituency_id: constId(county, b.constituency, F.ngcdf), financial_year: b.fy,
        kind: 'bursary', category: b.category ?? null, ...kes(b.amountKsh),
        ...provenance({ origin_file: file, source_order: i, source_document_id: s.doc, source_page: b.page ?? null, retrieved_on: ng.checked, verification_status: s.status, verification_note: b.note ?? null, attributes: omit(b, ['constituency', 'fy', 'category', 'amountKsh', 'sourceId', 'page', 'note']) }),
      });
    });
    ng.projects.forEach((p, i) => {
      const s = ngStatus(p.sourceId, `${file} project ${i}`);
      const actual = kes(p.actualKsh ?? null);
      tables.ngcdf_project.push({
        id: ngId('ngcdf-proj-', p), county_id: county, constituency_id: constId(county, p.constituency, F.ngcdf), ward_id: null, financial_year: p.fy,
        name: p.name, sector: p.sector ?? null, record_kind: p.kind ?? null, ...kes(p.amountKsh ?? null),
        actual_kes: actual.amount_kes, actual_recorded: actual.amount_recorded, status_text: p.status ?? null,
        ...provenance({ origin_file: file, source_order: i, source_document_id: s.doc, source_page: p.page ?? null, retrieved_on: ng.checked, verification_status: s.status, attributes: omit(p, ['constituency', 'fy', 'name', 'sector', 'amountKsh', 'actualKsh', 'status', 'sourceId', 'page', 'kind']) }),
      });
    });
    ng.audit.forEach((a, i) => {
      const s = ngStatus(a.sourceId, `${file} audit ${i}`);
      const cid = constId(county, a.constituency, F.ngcdf);
      const base = `${county === 'kisii' ? 'ngcdf-kisii-' : 'ngcdf-'}${slugify(a.constituency)}-${a.fy.replace('/', '-')}`;
      tables.audit_opinion.push({
        id: `${base}-opinion`, money_stream: 'ngcdf', county_id: county, constituency_id: cid, entity: `NG-CDF ${a.constituency}`, financial_year: a.fy, opinion: a.opinion,
        ...provenance({ origin_file: file, source_order: i, source_document_id: s.doc, source_page: a.page ?? null, retrieved_on: ng.checked, verification_status: 'AUDIT_FINDING' }),
      });
      (a.findings ?? []).forEach((f, j) => {
        tables.audit_finding.push({
          id: `${base}-finding-${j + 1}`, money_stream: 'ngcdf', county_id: county, constituency_id: cid, ward_id: null, entity: `NG-CDF ${a.constituency}`,
          financial_year: a.fy, section: null, title: f.title, summary: f.summary ?? null, ...kes(f.amountKsh ?? null), project_ref: null, status_later: null,
          ...provenance({ origin_file: file, source_order: i * 1000 + j, source_document_id: s.doc, source_page: f.page ?? null, retrieved_on: ng.checked, verification_status: 'AUDIT_FINDING', attributes: omit(f, ['title', 'summary', 'amountKsh', 'page']) }),
        });
      });
    });
  }

  // --- contracts -----------------------------------------------------------------------------
  const streamFor = (group) => (group === 'county' || group === 'assembly' ? 'county' : group === 'ng-cdf' ? 'ngcdf' : 'national');
  const roadAuthority = (agency) => (/^KeRRA\b/.test(agency ?? '') ? 'KeRRA' : /^KURA\b/.test(agency ?? '') ? 'KURA' : /^KeNHA\b/.test(agency ?? '') ? 'KeNHA' : null);
  for (const { county, ct, file } of [{ county: 'nyamira', ct: data.contracts, file: F.contracts }, { county: 'kisii', ct: data.kisiiContracts, file: F.kisiiContracts }]) {
    const cp = county === 'kisii' ? 'contracts-kisii-' : 'contracts-';
    for (const [key, s] of Object.entries(ct.sources)) {
      reg.add({ id: `${cp}${slugify(key)}`, title: s.title, titleGiven: true, issuer: s.publisher ?? null, url: s.url ?? null, date: s.date ?? null, kind: 'official', origin_file: file, attributes: { contracts_key: key, ...omit(s, ['title', 'publisher', 'url', 'date']) } });
    }
    ct.contracts.forEach((c, i) => {
      if (!ct.sources[c.source]) throw new Error(`${file} ${c.id}: unknown source ${c.source}`);
      for (const w of c.wards ?? []) wardOk(w, `${file} ${c.id}`);
      const fy = c.fy && FY.test(c.fy) ? c.fy : null;
      tables.contract.push({
        id: c.id, money_stream: streamFor(c.group), group_key: c.group, kind: c.kind, county_id: county,
        constituency_id: c.constituency ? constId(county, c.constituency, `${file} ${c.id}`) : null, ward_ids: c.wards ?? [],
        title: c.title, agency: c.agency ?? null, classification: roadAuthority(c.agency), tender_no: c.tenderNo ?? null,
        contractor: c.contractorWithheld ? null : c.contractor ?? null, contractor_withheld: Boolean(c.contractorWithheld),
        ...kes(c.amount ?? null), amount_label: c.amountLabel ?? null, amount_printed: c.amountPrinted ?? null,
        award_date: isoDateOrNull(c.awardDate), start_date: isoDateOrNull(c.startDate), end_date: isoDateOrNull(c.endDate),
        financial_year: fy, location: c.location ?? null, road_name: c.road ?? null, department: c.department ?? null, project_refs: c.projectIds ?? [],
        // The site labels the contracts tracker as official claims (contracts page).
        ...provenance({
          origin_file: file, source_order: i, source_document_id: `${cp}${slugify(c.source)}`, source_page: c.page ?? null, verification_status: 'OFFICIAL_RECORD',
          attributes: omit(c, ['id', 'group', 'national', 'kind', 'title', 'agency', 'tenderNo', 'contractor', 'contractorWithheld', 'amount', 'amountLabel', 'amountPrinted', 'awardDate', 'startDate', 'endDate', 'wards', 'constituency', 'location', 'road', 'department', 'source', 'page', 'projectIds', ...(fy || c.fy == null ? ['fy'] : [])]),
        }),
      });
    });
  }

  // --- county audit (Auditor-General) -------------------------------------------------------
  for (const { county, au, file } of [{ county: 'nyamira', au: data.audit, file: F.audit }, { county: 'kisii', au: data.kisiiAudit, file: F.kisiiAudit }]) {
    const ap = county === 'kisii' ? 'oag-kisii-' : 'oag-';
    for (const s of au.sources) reg.add({ id: `${ap}${s.id}`, title: s.title, titleGiven: true, issuer: 'Office of the Auditor-General', url: s.url ?? null, date: s.date ?? null, kind: 'official', origin_file: file, attributes: omit(s, ['id', 'title', 'url', 'date']) });
    const auDoc = (id, where) => {
      if (!au.sources.some((s) => s.id === id)) throw new Error(`${where}: unknown audit source ${id}`);
      return `${ap}${id}`;
    };
    au.opinions.forEach((o, i) => {
      tables.audit_opinion.push({
        id: `${ap}${slugify(o.entity)}-${o.fy.replace('/', '-')}-opinion`, money_stream: 'county', county_id: county, constituency_id: null, entity: o.entity, financial_year: o.fy, opinion: o.opinion,
        ...provenance({ origin_file: file, source_order: i, source_document_id: auDoc(o.sourceId, F.audit), source_page: o.page ?? null, retrieved_on: au.checked, verification_status: 'AUDIT_FINDING' }),
      });
    });
    au.findings.forEach((f, i) => {
      tables.audit_finding.push({
        id: `${ap}${f.id}`, money_stream: 'county', county_id: county, constituency_id: null, ward_id: wardOk(f.ward, `${file} ${f.id}`),
        entity: f.entity, financial_year: f.fy, section: f.section ?? null, title: f.title, summary: f.summary ?? null, ...kes(f.amountKsh ?? null),
        project_ref: f.project ?? null, status_later: f.statusLater ?? null,
        ...provenance({ origin_file: file, source_order: i, source_document_id: auDoc(f.sourceId, F.audit), source_page: f.page ?? null, retrieved_on: au.checked, verification_status: 'AUDIT_FINDING', attributes: omit(f, ['id', 'entity', 'fy', 'section', 'title', 'summary', 'amountKsh', 'ward', 'project', 'sourceId', 'page', 'statusLater']) }),
      });
    });
  }

  // --- observations (reviewed, published only) ---------------------------------------------
  const placeIds = new Set(tables.place.map((p) => p.id));
  const roadIds = new Set(tables.road.map((r) => r.id));
  const placeById = new Map(tables.place.map((p) => [p.id, p]));
  const wardIds = new Set(tables.ward.map((w) => w.id));
  (data.facilityObservations ?? []).forEach((o, i) => {
    if (!placeIds.has(o.facilityId)) throw new Error(`${F.facilityObservations} ${o.id}: unknown facility ${o.facilityId}`);
    const ground = groundColumns(o, { place: placeById.get(o.facilityId), wardIds, where: `${F.facilityObservations} ${o.id}` });
    tables.observation.push({
      id: o.id, kind: 'facility_capability', place_id: o.facilityId, road_id: null, ward_id: ground.ward_id, observed_on: o.observedOn,
      capability: o.capability, status: o.status, scope: o.scope ?? null, source_category: o.sourceCategory ?? null,
      photo_ref: ground.photo_ref, photo_faces_checked: ground.photos_checked, photo_plates_checked: ground.photos_checked, reviewed_at: o.reviewedAt ?? null, published_at: o.publishedAt ?? null,
      observed_at: ground.observed_at, location_precision: ground.location_precision, is_sensitive: ground.is_sensitive, lon: ground.lon, lat: ground.lat, photo_ids: ground.photo_ids,
      ...provenance({ origin_file: F.facilityObservations, source_order: i, source_ref: o.sourceRef ?? null, verification_status: statusFromEvidence(o.evidence, o.id),
        attributes: { source: o.source ?? null, category: o.category ?? null, ...(o.placeStatus ? { place_status: o.placeStatus, condition: o.condition ?? null } : {}) } }),
      entered_by: ground.entered_by, reviewed_by: ground.reviewed_by,
    });
  });
  (data.roadConditions ?? []).forEach((r, i) => {
    if (!roadIds.has(r.roadId)) throw new Error(`${F.roadConditions} ${r.id}: unknown road ${r.roadId}`);
    const ground = groundColumns(r, { place: null, wardIds, where: `${F.roadConditions} ${r.id}` });
    tables.road_condition_observation.push({
      id: r.id, road_id: r.roadId, grade: r.grade, observed_on: r.observedOn, scope: r.scope ?? null, source_category: r.sourceCategory ?? null,
      checks: r.checks ?? [], photo_ref: ground.photo_ref, photo_faces_checked: ground.photos_checked, photo_plates_checked: ground.photos_checked, reviewed_at: r.reviewedAt ?? null, published_at: r.publishedAt ?? null,
      ward_id: ground.ward_id, observed_at: ground.observed_at, location_precision: ground.location_precision, lon: ground.lon, lat: ground.lat, photo_ids: ground.photo_ids,
      ...provenance({ origin_file: F.roadConditions, source_order: i, source_ref: r.sourceRef ?? null, verification_status: statusFromEvidence(r.evidence, r.id), attributes: { source: r.source ?? null } }),
      entered_by: ground.entered_by, reviewed_by: ground.reviewed_by,
    });
  });

  // --- assembly records and statistics (migration 0009) --------------------------------------
  tables.assembly_record = buildAssemblyRows(data, { reg, provenance, slugify, statusFromEvidence, F });
  tables.statistic = buildStatisticRows(data, { reg, provenance, slugify, makeIdFactory, wardOk, constId, F });

  // --- source documents last (they are collected along the way) -----------------------------
  // A listing (a facility list, OSM, a discovery search) takes the level of the rows that cite it
  // when they all agree, e.g. the Kenya Master Health Facility List rows are all official.
  const cited = new Map();
  for (const [t, rows] of Object.entries(tables)) {
    if (t === 'source_document') continue;
    for (const r of rows) if (r.source_document_id) (cited.get(r.source_document_id) ?? cited.set(r.source_document_id, new Set()).get(r.source_document_id)).add(r.verification_status);
  }
  let di = 0;
  for (const d of reg.docs.values()) {
    const row = docRow(d, di++);
    const levels = cited.get(d.id);
    if (d.kind === 'listing' && levels?.size === 1) row.verification_status = [...levels][0];
    tables.source_document.push(row);
  }

  checkRows(tables);
  return { tables, warnings };
}

/**
 * Ground-verification columns of a reviewed observation (db/migrations/0008, docs/FIELD_TO_DATABASE.md). Records from
 * the website report form have none of the fields and get the defaults (ward level, no point, no photos). A sensitive
 * place, or a sensitive category, is never exact: its point is dropped here whatever the file says.
 */
export function groundColumns(o, { place = null, wardIds = null, where = o.id } = {}) {
  const photoIds = Array.isArray(o.photoIds) ? o.photoIds : [];
  const ward = o.wardId ?? null;
  if (ward && wardIds && !wardIds.has(ward)) throw new Error(`${where}: unknown ward ${ward}`);
  if (o.verificationStatus !== undefined && statusFromEvidence(o.evidence, where) !== o.verificationStatus) {
    throw new Error(`${where}: verificationStatus ${o.verificationStatus} does not match evidence ${o.evidence}`);
  }
  const sensitive = Boolean(place?.is_sensitive) || isSensitiveCategory(o.category ?? place?.category, place?.subtype);
  let precision = o.locationPrecision ?? 'ward_only';
  const has = typeof o.lon === 'number' && typeof o.lat === 'number';
  if (sensitive && precision === 'exact') precision = 'ward_only';
  if (precision === 'exact' && !has) precision = 'ward_only';
  return {
    ward_id: ward,
    observed_at: o.observedAt ?? null,
    location_precision: precision,
    is_sensitive: sensitive,
    lon: precision === 'exact' ? o.lon : null,
    lat: precision === 'exact' ? o.lat : null,
    // A photo id reaches the data only after the face and number-plate check (docs/PLACE_PHOTOS.md).
    photo_ids: photoIds,
    photo_ref: photoIds[0] ?? null,
    photos_checked: photoIds.length > 0,
    entered_by: o.mapper ?? null,
    reviewed_by: o.reviewer ?? null,
  };
}

/** Checks that hold for every row before anything is written. */
export function checkRows(tables) {
  const docIds = new Set(tables.source_document.map((d) => d.id));
  for (const [t, rows] of Object.entries(tables)) {
    const ids = new Set();
    for (const r of rows) {
      if (!r.id) throw new Error(`${t}: row without id`);
      if (ids.has(r.id)) throw new Error(`${t}: duplicate id ${r.id}`);
      ids.add(r.id);
      if (!VERIFICATION.includes(r.verification_status)) throw new Error(`${t} ${r.id}: bad verification_status`);
      if (r.source_document_id && !docIds.has(r.source_document_id)) throw new Error(`${t} ${r.id}: unknown source_document ${r.source_document_id}`);
      for (const k of ['amount_kes', 'actual_kes']) {
        if (k in r && r[k] !== null && !Number.isSafeInteger(r[k])) throw new Error(`${t} ${r.id}: ${k} is not an integer`);
      }
      if (t === 'observation' && r.is_sensitive && r.location_precision === 'exact') throw new Error(`observation ${r.id}: sensitive and exact`);
      if ((t === 'observation' || t === 'road_condition_observation') && r.location_precision !== 'exact' && r.lon !== null) throw new Error(`${t} ${r.id}: coordinates on a ${r.location_precision} row`);
      if (t === 'place') {
        if (r.is_sensitive && r.location_precision === 'exact') throw new Error(`place ${r.id}: sensitive and exact`);
        if (r.location_precision !== 'exact' && r.lon !== null) throw new Error(`place ${r.id}: coordinates on a ${r.location_precision} row`);
      }
    }
  }
}

export function countRows(tables) {
  return Object.fromEntries(TABLE_ORDER.map((t) => [t, tables[t].length]));
}
