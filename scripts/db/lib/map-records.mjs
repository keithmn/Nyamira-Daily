// Pure mapping for the files added in migration 0009: county assembly records (assembly_record) and
// public statistics (statistic). Called from buildRows in map.mjs; no I/O.
// Rules: every row names a source document and a page (or record reference), or the load stops;
// values are copied as printed, never estimated; no personal names beyond public office titles.
import { createHash } from 'node:crypto';

const sha = (s) => createHash('sha1').update(String(s)).digest('hex').slice(0, 12);
const ISO = /^\d{4}-\d{2}-\d{2}/;

// ---------------------------------------------------------------------------------------------
// Names: assembly records keep public office titles (the Speaker, the Governor, the Member for a
// ward) but not the names of the people. A name after an honorific, or after "Governor", becomes
// "[name withheld]". Stop words end a name so the rest of a title survives.

const STOP = ['for', 'to', 'as', 'the', 'of', 'and', 'on', 'in', 'at', 'by', 'from', 'with', 'county', 'government', 'nominee', 'nominees', 'ward', 'deputy', 'assistant', 'director', 'member', 'members', 'position', 'appointment', 'youth'];
const stopAlt = [...new Set(STOP.flatMap((w) => [w, w.toUpperCase(), w[0].toUpperCase() + w.slice(1)]))].join('|');
const WORD = String.raw`(?!(?:${stopAlt})\b)[A-Z][A-Za-z'’-]+`;
const NAME = String.raw`${WORD}(?:\s+${WORD}){0,3}(?:\s*\((?![^)]*\bWard\))[A-Z][A-Za-z'’ -]*\))?`;
const HONORIFIC_RE = new RegExp(String.raw`\b(?:Hon|HON|Mr|MR|Mrs|MRS|Ms|MS|Dr|DR|Prof|PROF|Eng|ENG|Rev|REV)\.?\s+${NAME}`, 'g');
const GOVERNOR_RE = new RegExp(String.raw`\b(Governor|GOVERNOR|Speaker|SPEAKER)\s+(?!'s\b)${NAME}`, 'g');

export const NAME_WITHHELD = '[name withheld]';

/** Replaces personal names that follow an honorific or an office word; keeps the office and the ward. */
export function withholdNames(text) {
  if (text === null || text === undefined) return text;
  return String(text)
    .replace(GOVERNOR_RE, (_m, office) => `${office} ${NAME_WITHHELD}`)
    .replace(HONORIFIC_RE, NAME_WITHHELD);
}

// ---------------------------------------------------------------------------------------------
// Assembly records

function hostOf(url) {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return '';
  }
}

function uniqueIds() {
  const seen = new Map();
  return (base) => {
    const n = (seen.get(base) ?? 0) + 1;
    seen.set(base, n);
    return n === 1 ? base : `${base}-${n}`;
  };
}

/**
 * Builds assembly_record rows. ctx: { reg, provenance, slugify, statusFromEvidence, F } where reg.add(doc)
 * registers a source document and returns its id.
 */
export function buildAssemblyRows(data, ctx) {
  const { reg, provenance, slugify, statusFromEvidence, F } = ctx;
  const rows = [];
  const uid = uniqueIds();
  const a = data.assembly;
  if (a) {
    const county = 'nyamira';
    const docFor = (url, title, where) => {
      if (!url) throw new Error(`${F.assembly} ${where}: no source URL`);
      const host = hostOf(url);
      const kenyaLaw = host.endsWith('kenyalaw.org');
      return reg.add({
        id: kenyaLaw ? `kenyalaw-${slugify(new URL(url).pathname)}` : `asm-src-${sha(url)}`,
        title: kenyaLaw ? 'Kenya Law, county legislation listing (County Government of Nyamira)' : title,
        titleGiven: kenyaLaw, issuer: kenyaLaw ? 'Kenya Law' : 'County Assembly of Nyamira', url, kind: 'official', origin_file: F.assembly,
      });
    };
    let order = 0;
    for (const s of a.sittings ?? []) {
      const date = ISO.test(s.date) ? s.date.slice(0, 10) : null;
      const title = `County Assembly of Nyamira, Hansard of the sitting on ${s.date}`;
      rows.push({
        id: uid(`asm-nyamira-sitting-${slugify(s.date)}`), county_id: county, record_kind: 'sitting', title: `Sitting of ${s.date}`,
        record_date: date, date_text: date && date !== s.date ? s.date : date ? null : s.date, year: date ? Number(date.slice(0, 4)) : null,
        stage: null, document_type: 'hansard', summary: null, items: (s.items ?? []).map(withholdNames), url: s.url ?? null,
        ...provenance({ origin_file: F.assembly, source_order: order++, source_document_id: docFor(s.url, title, `sitting ${s.date}`), source_page: `Hansard of ${s.date} (whole record)`, retrieved_on: a.checked, verification_status: 'OFFICIAL_RECORD', attributes: { names_withheld: true } }),
      });
    }
    order = 0;
    for (const b of a.bills ?? []) {
      const date = ISO.test(b.date ?? '') ? b.date.slice(0, 10) : null;
      rows.push({
        id: uid(`asm-nyamira-bill-${slugify(b.name)}`), county_id: county, record_kind: 'bill', title: withholdNames(b.name),
        record_date: date, date_text: date ? null : b.date ?? null, year: date ? Number(date.slice(0, 4)) : null,
        stage: withholdNames(b.stage ?? null), document_type: 'bill', summary: withholdNames(b.summary ?? null), items: [], url: b.url ?? null,
        ...provenance({ origin_file: F.assembly, source_order: order++, source_document_id: docFor(b.url, `County Assembly of Nyamira, record of ${b.date}`, `bill ${b.name}`), source_page: `Record of ${b.date ?? 'undated'} (whole record)`, retrieved_on: a.checked, verification_status: 'OFFICIAL_RECORD', attributes: { names_withheld: true } }),
      });
    }
    order = 0;
    for (const x of a.acts ?? []) {
      rows.push({
        id: uid(`asm-nyamira-act-${slugify(x.name)}`), county_id: county, record_kind: 'act', title: withholdNames(x.name),
        record_date: null, date_text: null, year: x.year ?? null, stage: 'Act', document_type: 'act', summary: withholdNames(x.summary ?? null), items: [], url: x.url ?? null,
        ...provenance({ origin_file: F.assembly, source_order: order++, source_document_id: docFor(x.url, null, `act ${x.name}`), source_page: `Listing entry: ${withholdNames(x.name)}`, retrieved_on: a.checked, verification_status: 'OFFICIAL_RECORD' }),
      });
    }
  }

  const live = data.livingAssembly;
  if (live) {
    (live.documents ?? []).forEach((d, i) => {
      if (!['kisii', 'nyamira'].includes(d.county)) throw new Error(`${F.livingAssembly} ${d.id}: unknown county ${d.county}`);
      if (!d.url && !d.page) throw new Error(`${F.livingAssembly} ${d.id}: no URL or page`);
      const site = reg.add({
        id: `asm-site-${d.county}`, title: d.source ?? `County Assembly of ${d.county === 'kisii' ? 'Kisii' : 'Nyamira'} website`, titleGiven: Boolean(d.source),
        issuer: `County Assembly of ${d.county === 'kisii' ? 'Kisii' : 'Nyamira'}`, url: d.page ? `https://${hostOf(d.page)}/` : null, kind: 'official', origin_file: F.livingAssembly,
      });
      const date = typeof d.date === 'string' && ISO.test(d.date) ? d.date.slice(0, 10) : null;
      rows.push({
        id: d.id, county_id: d.county, record_kind: 'document', title: withholdNames(d.title), record_date: date,
        date_text: date ? null : typeof d.date === 'string' ? d.date : null, year: date ? Number(date.slice(0, 4)) : null,
        stage: null, document_type: d.type ?? null, summary: null, items: [], url: d.url ?? null,
        ...provenance({
          origin_file: F.livingAssembly, source_order: i, source_document_id: site, source_page: d.page ?? d.url, source_ref: d.url ?? null,
          retrieved_on: (d.last_seen ?? '').slice(0, 10), verification_status: statusFromEvidence(d.evidence, `${F.livingAssembly} ${d.id}`),
          attributes: { filed_under: d.filed_under ?? null, uploaded: d.uploaded ?? null, first_seen: d.first_seen ?? null, last_seen: d.last_seen ?? null, names_withheld: true },
        }),
      });
    });
  }
  return rows;
}

// ---------------------------------------------------------------------------------------------
// Statistics

const KNBS_VOLUMES = {
  I: 'Population by County and Sub-County',
  II: 'Distribution of Population by Administrative Units',
  III: 'Distribution of Population by Age and Sex',
  IV: 'Distribution of Population by Socio-Economic Characteristics',
};
const VOLUME_NUMBERS = { 1: 'I', 2: 'II', 3: 'III', 4: 'IV' };

/** Which 2019 census volume a source string or URL names first, or null. */
export function knbsVolume(text) {
  const m = String(text ?? '').match(/Volume[\s-]+(IV|III|II|I|[1-4])\b/i);
  if (!m) return null;
  const v = m[1].toUpperCase();
  return VOLUME_NUMBERS[v] ?? v;
}

/** The table named in a source string, e.g. "Table 2.15", or null. */
export function tableOf(text) {
  const m = String(text ?? '').match(/\bTables?\s+([0-9IVX]+(?:\.[0-9]+[a-z]?)?)/);
  return m ? `Table ${m[1]}` : null;
}

const CENSUS_FIELDS = {
  population: 'persons', male: 'persons', female: 'persons', intersex: 'persons', householdPopulation: 'persons',
  households: 'households', conventionalHouseholds: 'households', groupQuarters: 'households',
  avgHouseholdSize: 'persons per household', areaKm2: 'sq km', density: 'persons per sq km',
};
const SUBLOC_FIELDS = {
  total: ['population', 'persons'], male: ['male', 'persons'], female: ['female', 'persons'], intersex: ['intersex', 'persons'],
  households: ['households', 'households'], householdsConventional: ['conventionalHouseholds', 'households'], groupQuarters: ['groupQuarters', 'households'],
  areaSqKm: ['areaKm2', 'sq km'], density: ['density', 'persons per sq km'],
};

/**
 * Builds statistic rows. ctx: { reg, provenance, slugify, makeIdFactory, wardOk, constId, F }.
 * Throws when a figure has no source or page.
 */
export function buildStatisticRows(data, ctx) {
  const { reg, provenance, slugify, makeIdFactory, wardOk, constId, F } = ctx;
  const rows = [];
  const id = makeIdFactory();

  const censusDoc = (sourceText, url, file) => {
    const vol = knbsVolume(sourceText) ?? knbsVolume(url);
    if (vol) {
      return reg.add({
        id: `knbs-kphc-2019-vol-${vol.toLowerCase()}`, title: `KNBS, 2019 Kenya Population and Housing Census, Volume ${vol}: ${KNBS_VOLUMES[vol]}`, titleGiven: true,
        issuer: 'Kenya National Bureau of Statistics', url: url && knbsVolume(url) === vol ? url : null, kind: 'official', origin_file: file,
      });
    }
    if (!sourceText && !url) return null;
    return reg.add({ id: `stat-src-${sha(url || sourceText)}`, title: sourceText || url, titleGiven: Boolean(sourceText), url: url ?? null, kind: 'official', origin_file: file });
  };

  const push = (file, order, r) => {
    if (!r.source_document_id) throw new Error(`${file} ${r.area_name} ${r.measure}: no source document`);
    if (r.source_page === null || r.source_page === undefined || r.source_page === '') throw new Error(`${file} ${r.area_name} ${r.measure}: no page`);
    if (typeof r.value !== 'number' || !Number.isFinite(r.value)) throw new Error(`${file} ${r.area_name} ${r.measure}: value is not a number`);
    const key = { d: r.dataset, c: r.county_id, l: r.area_level, a: r.area_path ?? r.area_name, m: r.measure, k: r.category ?? null, y: r.year };
    rows.push({
      id: id(`stat-${r.dataset}-`, key), dataset: r.dataset, county_id: r.county_id, constituency_id: r.constituency_id ?? null, ward_id: r.ward_id ?? null,
      area_level: r.area_level, area_name: r.area_name, area_path: r.area_path ?? null, year: r.year ?? null,
      period_text: r.year === null || r.year === undefined ? 'No year given in the source' : null, measure: r.measure, category: r.category ?? null,
      value: r.value, unit: r.unit, value_printed: r.value_printed ?? null,
      ...provenance({
        origin_file: file, source_order: order, source_document_id: r.source_document_id, source_page: r.source_page, source_ref: r.source_ref ?? null,
        retrieved_on: r.retrieved_on ?? null, verification_status: 'OFFICIAL_RECORD', verification_note: r.verification_note ?? null, attributes: r.attributes ?? {},
      }),
    });
  };

  // --- census.json and counties/kisii/census.json ------------------------------------------
  const census = (c, county, file) => {
    if (!c) return;
    let order = 0;
    const fields = (obj, base) => {
      for (const [k, unit] of Object.entries(CENSUS_FIELDS)) {
        if (obj[k] === null || obj[k] === undefined) continue;
        push(file, order++, { ...base, measure: k, value: obj[k], unit });
      }
    };
    const cc = c.county;
    const countyBase = {
      dataset: 'census', county_id: county, area_level: 'county', area_name: cc.name, year: 2019,
      source_document_id: censusDoc(cc.source, cc.url, file), source_page: cc.page, retrieved_on: c.checked,
      attributes: { table: tableOf(cc.source), source_text: cc.source },
    };
    fields(cc, countyBase);
    for (const part of ['rural', 'urban']) {
      const p = cc[part];
      if (!p) continue;
      for (const [k, unit] of Object.entries(CENSUS_FIELDS)) {
        if (p[k] === null || p[k] === undefined) continue;
        push(file, order++, { ...countyBase, category: part, measure: k, value: p[k], unit, source_document_id: censusDoc(p.source, null, file), source_page: p.page, attributes: { table: tableOf(p.source), source_text: p.source } });
      }
    }
    for (const s of c.subCounties ?? []) {
      fields(s, {
        dataset: 'census', county_id: county, area_level: 'sub_county', area_name: s.name, year: 2019,
        source_document_id: censusDoc(s.source, s.url, file), source_page: s.page, retrieved_on: c.checked,
        attributes: { table: tableOf(s.source), source_text: s.source, knbs_name: s.knbsName ?? null, constituency_mapping: s.constituencyMapping ?? null },
      });
    }
    for (const w of c.wards ?? []) {
      const ward = wardOk(w.ward, `${file} ward ${w.ward}`);
      const constituency_id = w.constituency ? constId(county, w.constituency, file) : null;
      const base = { dataset: 'census', county_id: county, area_level: 'ward', area_name: w.ward, ward_id: ward, constituency_id, retrieved_on: c.checked };
      for (const k of ['population', 'areaKm2', 'density']) {
        if (w[k] === null || w[k] === undefined) continue;
        push(file, order++, { ...base, measure: k, value: w[k], unit: CENSUS_FIELDS[k], year: w.year ?? 2019, source_document_id: censusDoc(w.source, null, file), source_page: w.page, attributes: { basis: w.basis ?? null } });
      }
      const voters = { votersRegisteredEarlier: 'registered voters', eligibleVotingPopulationEarlier: 'persons', pollingStationsEarlier: 'polling stations' };
      for (const [k, unit] of Object.entries(voters)) {
        if (w[k] === null || w[k] === undefined) continue;
        push(file, order++, {
          ...base, measure: k, value: w[k], unit, year: 2018,
          source_document_id: censusDoc(w.votersEarlierSource, w.votersEarlierUrl, file), source_page: w.votersEarlierPage,
          verification_note: w.votersEarlierBasis ?? null, attributes: { table: tableOf(w.votersEarlierSource), source_text: w.votersEarlierSource, year_basis: 'Table source line: IEBC 2018 (the 2017 election register era), not the 2022 register' },
        });
      }
      // censusUnitsWithSameName is not loaded: those are administrative units, not ward figures.
    }
    for (const a of c.age ?? []) {
      if (a.count === null || a.count === undefined) continue; // a note row ("Sex detail"), no figure
      const base = { dataset: 'census', county_id: county, area_level: 'county', area_name: cc.name, year: 2019, category: a.band, source_document_id: censusDoc(a.source, a.url, file), source_page: a.page, retrieved_on: c.checked, verification_note: a.note ?? 'Band summed from the published 5-year groups' };
      push(file, order++, { ...base, measure: 'population_by_age', value: a.count, unit: 'persons', attributes: { table: tableOf(a.source), source_text: a.source } });
      if (a.share !== null && a.share !== undefined) push(file, order++, { ...base, measure: 'population_share_by_age', value: a.share, unit: 'percent', attributes: { table: tableOf(a.source), source_text: a.source, unit_as_printed: a.shareUnit ?? null } });
    }
    for (const x of c.indicators ?? []) {
      push(file, order++, {
        dataset: 'census', county_id: county, area_level: 'county', area_name: cc.name, year: 2019, measure: slugify(x.name).slice(0, 120), value: x.value, unit: x.unit,
        source_document_id: censusDoc(x.source, x.url, file), source_page: x.page, retrieved_on: c.checked, verification_note: x.definition ?? null,
        attributes: { table: tableOf(x.source), indicator: x.name, source_text: x.source },
      });
    }
  };
  census(data.census, 'nyamira', F.census);
  census(data.kisiiCensus, 'kisii', F.kisiiCensus);

  // --- census-social.json (Nyamira, Volume IV) ---------------------------------------------
  const cs = data.censusSocial;
  if (cs) {
    const doc = censusDoc(cs.source.title, cs.source.url, F.censusSocial);
    let order = 0;
    for (const t of cs.tables) {
      for (const r of t.rows) {
        if (r.value === null || r.value === undefined) continue; // printed as '-' (no figure)
        const countyLevel = /county$/i.test(r.area);
        push(F.censusSocial, order++, {
          dataset: 'census_social', county_id: 'nyamira', area_level: countyLevel ? 'county' : 'sub_county', area_name: r.area, year: 2019,
          measure: t.id, category: r.category, value: r.value, unit: r.measure === 'per cent' ? 'percent' : 'number', value_printed: r.printed ?? null,
          source_document_id: doc, source_page: `p.${r.pagePrinted ?? t.pagePrinted} (printed)`, retrieved_on: cs.checked,
          attributes: { table: t.table, table_title: t.title, base: t.base },
        });
      }
    }
  }

  // --- sublocations.json (Nyamira, Volume II Table 2.4) -------------------------------------
  const sl = data.sublocations;
  if (sl) {
    const doc = censusDoc(sl.source.title, sl.source.url, F.sublocations);
    let order = 0;
    for (const r of sl.rows) {
      const area_path = [r.subCounty, r.division, r.location, r.subLocation].join(' / ');
      for (const [k, [measure, unit]] of Object.entries(SUBLOC_FIELDS)) {
        if (r[k] === null || r[k] === undefined) continue;
        push(F.sublocations, order++, {
          dataset: 'sublocation', county_id: 'nyamira', area_level: 'sub_location', area_name: r.subLocation, area_path, year: 2019,
          measure, value: r[k], unit, source_document_id: doc, source_page: `p.${r.printedPage} (PDF p.${r.pdfPage})`, retrieved_on: sl.checked,
          attributes: { table: 'Table 2.4' },
        });
      }
    }
  }

  // --- schools.json and health.json (Nyamira) -----------------------------------------------
  const items = (file, set, dataset) => {
    if (!set) return;
    const docs = new Map();
    for (const s of set.sources) {
      docs.set(s.id, reg.add({ id: `src-${slugify(s.id)}`, title: s.title, titleGiven: true, issuer: s.publisher ?? null, url: s.url ?? null, kind: 'official', origin_file: file, attributes: { page_note: s.pageNote ?? null, data_year: s.dataYear ?? null } }));
    }
    set.items.forEach((it, i) => {
      const doc = docs.get(it.sourceId);
      if (!doc) throw new Error(`${file} item ${i}: unknown sourceId ${it.sourceId}`);
      const county = /^kisii/i.test(it.area) ? 'kisii' : 'nyamira';
      const zone = it.level !== 'county';
      const extra = Object.fromEntries(Object.entries(it).filter(([k]) => !['indicator', 'value', 'unit', 'year', 'level', 'area', 'sourceId', 'page'].includes(k)));
      push(file, i, {
        dataset, county_id: county, area_level: zone ? 'zone' : 'county', area_name: it.area, year: it.year,
        measure: slugify(it.indicator).slice(0, 120), value: it.value, unit: it.unit, source_document_id: doc, source_page: it.page, retrieved_on: set.checked,
        verification_note: zone ? `Area level as recorded: ${it.level}` : null,
        attributes: { indicator: it.indicator, table: tableOf(it.page), ...(Object.keys(extra).length ? { detail: extra } : {}) },
      });
    });
  };
  items(F.schools, data.schools, 'schools');
  items(F.health, data.health, 'health');

  return rows;
}
