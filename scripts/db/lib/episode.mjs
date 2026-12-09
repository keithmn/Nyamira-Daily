// Episode data sheets (pure, no I/O): civic rows -> the editor's data sheet, a needs-source list,
// sources for the video description and a checks report. Works the same on rows built from the
// site's JSON (buildRows) and rows read back from the civic database (readTables).
//
// Rules (docs/EPISODE_SHEETS.md, editing brief section 4):
// - every sheet row has a source document and a page; rows without them go to needs-source, never the sheet;
// - percentages are computed here from two figures shown in the sheet, from the same document, county and year;
// - Kisii and Nyamira are never summed or ranked against each other: totals need --county, and a
//   two-county sheet lists each county on its own (Kisii first) with a warning row;
// - NG-CDF and NGAAF rows are labelled national money;
// - sensitive or ward-level locations never get coordinates (or photo ids, for sensitive ones);
// - the right-of-reply columns are left empty for the editor.
import path from 'node:path';
import { createHash } from 'node:crypto';

export const SHEET_COLUMNS = [
  'id', 'label', 'value', 'unit', 'period', 'source_doc', 'table', 'page', 'rounding_note', 'verification_status', 'county',
  'facility', 'ward', 'type', 'budget', 'contractor', 'completion_pct', 'status', 'lat', 'lon', 'location_precision',
  'observed_at', 'photo_ids', 'response_status', 'response_text', 'asked_on',
];
export const NEEDS_SOURCE_COLUMNS = ['id', 'label', 'county', 'reason'];
export const TOPICS = ['budget', 'ngcdf', 'contracts', 'audit', 'facilities', 'roads', 'budget-vs-ground'];
export const COUNTIES = ['kisii', 'nyamira']; // Kisii first wherever both appear
const COUNTY_NAME = { kisii: 'Kisii', nyamira: 'Nyamira' };
const FY_RE = /^\d{4}\/\d{2}$/;
export const TWO_COUNTY_WARNING = 'Two counties: Kisii and Nyamira are listed separately, Kisii first. Never add them together or rank one against the other. No totals are given; run with --county for totals.';
export const VERIFICATION_LABEL = {
  UNVERIFIED: 'Unverified (someone told us)',
  OFFICIAL_RECORD: 'Official record',
  AUDIT_FINDING: 'Auditor-General finding',
  GROUND_VERIFIED: 'Ground verified (dated visit)',
  ELDER_OR_ACADEMIC_VERIFIED: 'Elder or academic verified',
};
const MEASURE_LABEL = {
  total_budget: 'Total budget', total_expenditure: 'Total spending', development_expenditure: 'Development spending',
  recurrent_expenditure: 'Recurrent spending', own_source_revenue_target: 'Own-source revenue target', own_source_revenue: 'Own-source revenue raised',
  equitable_share: 'Equitable share', equitable_share_allocated: 'Equitable share allocated', equitable_share_received: 'Equitable share received', pending_bills: 'Pending bills', compensation: 'Compensation of employees', operations: 'Operations and maintenance',
  recurrent: 'Recurrent budget', development: 'Development budget', total: 'Total budget', budgeted: 'Budgeted', spent: 'Spent', contract: 'Contract sum',
};

const num = (v) => (v === null || v === undefined || v === '' ? null : Number(v));
const hash = (s) => createHash('sha1').update(String(s)).digest('hex').slice(0, 10);
const measureLabel = (m) => MEASURE_LABEL[m] ?? String(m ?? '').replace(/_/g, ' ');

/** The table named in a page or source note ("p.43 (Table 18)" -> "Table 18"), or ''. */
export function tableFrom(...texts) {
  for (const t of texts) {
    const m = String(t ?? '').match(/\b(?:Table|T)\s?([0-9IVX]+(?:\.[0-9]+[a-z]?)?)\b/);
    if (m) return `Table ${m[1]}`;
  }
  return '';
}

/** A money row's figure as recorded (cents kept) and its rounding note. */
export function moneyValue(row) {
  if (row.amount_recorded !== null && row.amount_recorded !== undefined) {
    return { value: Number(row.amount_recorded), note: 'Printed with cents; shown as printed' };
  }
  const v = num(row.amount_kes);
  if (v === null) return { value: null, note: 'Not printed in the source' };
  if (row.attributes?.unit_as_published === 'KSh million') return { value: v, note: `Printed as KSh ${v / 1e6} million; converted exactly to shillings` };
  return { value: v, note: 'Exact figure as recorded; no rounding' };
}

/** Percentage computed from two figures, rounded to one decimal place. */
export function percent(part, whole) {
  const a = num(part);
  const b = num(whole);
  if (a === null || b === null || b === 0) return null;
  return Math.round((a / b) * 1000) / 10;
}

/** The rounding unit of printed figures: the largest power of ten that divides them all (at least 1). */
export function printedUnit(values) {
  let unit = 1;
  while (unit < 1e12 && values.every((v) => Number.isInteger(Number(v) / (unit * 10)))) unit *= 10;
  return unit;
}

/** Sum of shilling figures without floating-point drift (cents kept). */
export function sumMoney(values) {
  const cents = values.reduce((s, v) => s + Math.round(Number(v) * 100), 0);
  return cents / 100;
}

/** Refuses an output folder inside the repo (sheets carry editor notes and must stay out of Git). */
export function checkOutDir(outDir, repoRoot) {
  const abs = path.resolve(outDir);
  const rel = path.relative(path.resolve(repoRoot), abs);
  if (rel === '' || (!rel.startsWith('..') && !path.isAbsolute(rel))) {
    throw new Error(`--out must be outside the repo (${abs} is inside it). Use a folder such as C:\\Users\\<you>\\GusiiData\\episodes\\<slug>.`);
  }
  return abs;
}

/** Resolves --county, --constituency, --ward, --fy and --topic against the rows. Throws a plain message on a bad scope. */
export function resolveScope(tables, opts = {}) {
  const topic = opts.topic ?? 'budget';
  if (!TOPICS.includes(topic)) throw new Error(`--topic must be one of: ${TOPICS.join(', ')}`);
  let county = opts.county ? String(opts.county).toLowerCase() : null;
  if (county && !COUNTIES.includes(county)) throw new Error('--county must be kisii or nyamira');
  if (opts.fy && !FY_RE.test(opts.fy)) throw new Error('--fy must look like 2025/26');
  let ward = null;
  let constituency = null;
  if (opts.ward) {
    ward = tables.ward.find((w) => w.id === opts.ward || w.name.toLowerCase() === String(opts.ward).toLowerCase());
    if (!ward) throw new Error(`Unknown ward ${opts.ward} (use the ward slug, e.g. township or bomariba)`);
  }
  if (opts.constituency) {
    const q = String(opts.constituency).toLowerCase();
    const slug = q.replace(/[^a-z0-9]+/g, '-');
    constituency = tables.constituency.find((c) => c.id === opts.constituency || c.name.toLowerCase() === q || c.name.toLowerCase().replace(/[^a-z0-9]+/g, '-') === slug);
    if (!constituency) throw new Error(`Unknown constituency ${opts.constituency}`);
  }
  if (ward && constituency && ward.constituency_id !== constituency.id) throw new Error(`Ward ${ward.id} is not in ${constituency.name}`);
  const implied = ward?.county_id ?? constituency?.county_id ?? null;
  if (county && implied && county !== implied) throw new Error(`--county ${county} does not match the ward or constituency (${implied})`);
  county = county ?? implied;
  if (ward && !constituency) constituency = tables.constituency.find((c) => c.id === ward.constituency_id) ?? null;
  const wardIds = ward ? [ward.id] : constituency ? tables.ward.filter((w) => w.constituency_id === constituency.id).map((w) => w.id) : null;
  const slug = opts.slug ?? [topic, county ?? 'both-counties', constituency && !ward ? slugText(constituency.name) : null, ward?.id, opts.fy?.replace('/', '-')].filter(Boolean).join('-');
  return { topic, county, constituency, ward, wardIds, fy: opts.fy ?? null, slug, twoCounty: !county };
}
const slugText = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/**
 * Builds the sheet. tables: civic rows (buildRows or readTables). siteData (optional): the site's
 * JSON, for checks against printed totals that are not loaded as rows.
 * Returns { scope, rows, needsSource, checks, sources }.
 */
export function buildEpisodeSheet(tables, opts = {}, { siteData = null } = {}) {
  const scope = resolveScope(tables, opts);
  const docs = new Map(tables.source_document.map((d) => [d.id, d]));
  const wardName = new Map(tables.ward.map((w) => [w.id, w.name]));
  const constName = new Map(tables.constituency.map((c) => [c.id, c.name]));
  const wardSet = scope.wardIds ? new Set(scope.wardIds) : null;
  const rows = [];
  const needsSource = [];
  const checks = [];
  const usedDocs = new Map(); // doc id -> { doc, pages:Set, tables:Set, levels:Set }

  const countyOk = (c) => !scope.county || c === scope.county;
  const fyOk = (r) => !scope.fy || r.financial_year === scope.fy;
  const areaOk = (r) => {
    if (!countyOk(r.county_id)) return false;
    if (!wardSet) return true;
    if (r.ward_id && wardSet.has(r.ward_id)) return true;
    if (Array.isArray(r.ward_ids) && r.ward_ids.some((w) => wardSet.has(w))) return true;
    if (!scope.ward && scope.constituency && r.constituency_id === scope.constituency.id) return true;
    return false;
  };

  /** Adds a row to the sheet, or to needs-source when it has no document or no page. */
  const add = (r, { docId, doc: docGiven = null, page, reason }) => {
    const doc = docGiven ?? (docId ? docs.get(docId) : null);
    const pageText = page === null || page === undefined ? '' : String(page).trim();
    const full = {
      ...Object.fromEntries(SHEET_COLUMNS.map((c) => [c, ''])),
      ...r,
      source_doc: doc ? doc.title : '',
      page: pageText,
      table: r.table || tableFrom(pageText, doc?.page_refs),
      county: COUNTY_NAME[r.county] ?? r.county ?? '',
      response_status: '', response_text: '', asked_on: '', // right of reply: the editor fills these
    };
    if (!doc || !pageText) {
      needsSource.push({ id: full.id, label: full.label, county: full.county, reason: reason ?? (!doc ? 'No source document' : 'No page or record reference') });
      return null;
    }
    const u = usedDocs.get(doc.id) ?? usedDocs.set(doc.id, { doc, pages: new Set(), tables: new Set(), levels: new Set() }).get(doc.id);
    for (const pg of pageText.split('; ')) u.pages.add(pg);
    if (full.table) u.tables.add(full.table);
    u.levels.add(full.verification_status);
    rows.push(full);
    return full;
  };

  const areaLabel = (r) => (r.ward_id ? `${wardName.get(r.ward_id) ?? r.ward_id} ward` : r.constituency_id ? `${constName.get(r.constituency_id) ?? r.constituency_id} constituency` : `${COUNTY_NAME[r.county_id]} County`);
  const period = (r) => r.financial_year ?? r.period_text ?? '';

  // --- money rows ------------------------------------------------------------------------------
  const moneyRow = (table, r, label, extra = {}) => {
    const m = moneyValue(r);
    return add({
      id: `${table}:${r.id}`, label, value: m.value ?? '', unit: m.value === null ? '' : 'KES', period: period(r),
      rounding_note: m.note, verification_status: r.verification_status, county: r.county_id, ...extra,
    }, { docId: r.source_document_id, page: r.source_page });
  };
  const nationalLabel = (stream) => (stream === 'ngcdf' ? 'National money (NG-CDF), not county money' : stream === 'ngaaf' ? 'National money (NGAAF), not county money' : stream === 'national' ? 'National money, not county money' : 'County money');

  const byCounty = (list) => COUNTIES.flatMap((c) => list.filter((r) => r.county_id === c));
  const ord = (a, b) => String(a.origin_file ?? '').localeCompare(String(b.origin_file ?? '')) || (num(a.source_order) ?? 0) - (num(b.source_order) ?? 0) || String(a.id).localeCompare(String(b.id));

  const sheetBudget = () => {
    const lines = byCounty(tables.budget_line.filter((r) => areaOk(r) && fyOk(r) && (!wardSet || r.ward_id)).sort(ord));
    for (const r of lines) {
      const what = r.item ?? r.department ?? 'County total';
      moneyRow('budget_line', r, `${nationalLabel('county')}: ${areaLabel(r)}, ${period(r)}: ${what} (${measureLabel(r.measure)}${r.stage ? `, ${r.stage}` : ''})`);
    }
    percentRows(lines);
    totalRows('budget_line', lines, (r) => [r.county_id, r.ward_id ?? '', period(r), r.measure, r.source_document_id].join('|'), (r, n) => `Total of ${n} ${measureLabel(r.measure).toLowerCase()} lines, ${areaLabel(r)}, ${period(r)} (computed)`);
    printedTotalChecks(lines);
    return lines.length;
  };

  const sheetNgcdf = () => {
    const allocs = byCounty(tables.ngcdf_allocation.filter((r) => areaOk(r) && fyOk(r)).sort(ord));
    const projects = byCounty(tables.ngcdf_project.filter((r) => areaOk(r) && fyOk(r)).sort(ord));
    for (const r of allocs) moneyRow('ngcdf_allocation', r, `${nationalLabel('ngcdf')}: ${areaLabel(r)}, ${r.financial_year}: ${r.kind === 'bursary' ? `bursaries${r.category ? ` (${r.category})` : ''}` : 'allocation'}`);
    for (const r of projects) {
      const out = moneyRow('ngcdf_project', r, `${nationalLabel('ngcdf')}: ${areaLabel(r)}, ${r.financial_year}: ${r.name}${r.record_kind ? ` (${r.record_kind})` : ''}`, { status: r.status_text ?? '' });
      const p = percent(r.actual_recorded ?? r.actual_kes, r.amount_recorded ?? r.amount_kes);
      if (out && p !== null) {
        add({
          id: `pct:ngcdf_project:${r.id}:spent`, label: `${nationalLabel('ngcdf')}: ${r.name}: spent as a share of its budget (computed)`, value: p, unit: 'percent', period: r.financial_year,
          rounding_note: `Computed by this script: actual ${num(r.actual_recorded ?? r.actual_kes)} / budget ${num(r.amount_recorded ?? r.amount_kes)} x 100, same row and document, rounded to 1 decimal place`,
          verification_status: r.verification_status, county: r.county_id,
        }, { docId: r.source_document_id, page: r.source_page });
        checks.push(`RECOMPUTED ${r.name.slice(0, 60)} (${r.financial_year}): spent ${p}% of budget`);
      }
    }
    totalRows('ngcdf_project', projects, (r) => [r.county_id, r.constituency_id, r.financial_year, r.source_document_id].join('|'), (r, n) => `${nationalLabel('ngcdf')}: total of ${n} project lines, ${areaLabel(r)}, ${r.financial_year} (computed)`);
    return allocs.length + projects.length;
  };

  const sheetContracts = () => {
    const list = byCounty(tables.contract.filter((r) => areaOk(r) && fyOk(r)).sort(ord));
    for (const r of list) {
      const progress = r.attributes?.progress ?? '';
      const pct = String(progress).match(/^(\d+(?:\.\d+)?)\s*%/);
      moneyRow('contract', r, `${nationalLabel(r.money_stream)}: ${r.title}${r.agency ? ` (${r.agency})` : ''}${r.amount_label ? `, ${r.amount_label}` : ''}`, {
        facility: r.location ?? r.road_name ?? '', ward: (r.ward_ids ?? []).map((w) => wardName.get(w) ?? w).join('; '), type: r.kind ?? '',
        budget: '', contractor: r.contractor_withheld ? '' : r.contractor ?? '', completion_pct: pct ? Number(pct[1]) : '', status: progress,
      });
    }
    return list.length;
  };

  const sheetAudit = () => {
    const ops = byCounty(tables.audit_opinion.filter((r) => countyOk(r.county_id) && fyOk(r) && (!scope.constituency || r.constituency_id === scope.constituency.id || (!r.constituency_id && !scope.ward))).sort(ord));
    const fs = byCounty(tables.audit_finding.filter((r) => fyOk(r) && (wardSet ? areaOk(r) : countyOk(r.county_id))).sort(ord));
    for (const r of ops) {
      add({ id: `audit_opinion:${r.id}`, label: `Auditor-General opinion, ${nationalLabel(r.money_stream).toLowerCase()}: ${r.entity}, ${r.financial_year}: ${r.opinion}`, value: '', unit: '', period: r.financial_year, rounding_note: '', verification_status: r.verification_status, county: r.county_id }, { docId: r.source_document_id, page: r.source_page });
    }
    for (const r of fs) {
      const m = moneyValue(r);
      add({
        id: `audit_finding:${r.id}`, label: `Auditor-General finding (a question to ask, not proof of wrongdoing), ${nationalLabel(r.money_stream).toLowerCase()}: ${r.entity}, ${r.financial_year}: ${r.title}`,
        value: m.value ?? '', unit: m.value === null ? '' : 'KES', period: r.financial_year, rounding_note: m.value === null ? '' : m.note, verification_status: r.verification_status, county: r.county_id,
        ward: r.ward_id ? wardName.get(r.ward_id) ?? r.ward_id : '', status: r.status_later ?? '',
      }, { docId: r.source_document_id, page: r.source_page });
    }
    return ops.length + fs.length;
  };

  // --- facility rows (places, roads, ground observations) ---------------------------------------
  // A reviewed visit is its own source: the visit record, cited by its id.
  const visitDoc = (o) => ({ id: `visit:${o.id}`, title: o.attributes?.source ? `${o.attributes.source}: reviewed field visit` : 'Gusii Daily field visit, reviewed by an editor', issuer: 'Gusii Daily', url: '' });
  const latest = (list) => [...list].sort((a, b) => String(b.observed_on).localeCompare(String(a.observed_on)) || String(b.observed_at ?? '').localeCompare(String(a.observed_at ?? '')))[0] ?? null;
  const coords = (r, sensitive) => (r.location_precision === 'exact' && !sensitive && r.lon !== null && r.lon !== undefined ? { lat: num(r.lat), lon: num(r.lon) } : { lat: '', lon: '' });

  const sheetPlaces = () => {
    const places = byCounty(tables.place.filter((p) => p.dataset === 'facility' && areaOk(p)).sort(ord));
    for (const p of places) {
      const obs = latest(tables.observation.filter((o) => o.place_id === p.id));
      const sensitive = Boolean(p.is_sensitive || obs?.is_sensitive);
      const c = coords(p, sensitive);
      const base = {
        facility: p.name, ward: p.ward_id ? wardName.get(p.ward_id) ?? p.ward_id : '', type: [p.category, p.subtype].filter(Boolean).join(': '),
        location_precision: sensitive && p.location_precision === 'exact' ? 'ward_only' : p.location_precision, county: p.county_id,
      };
      add({ id: `place:${p.id}`, label: `Place: ${p.name} (${base.type})`, value: '', unit: '', period: '', rounding_note: '', verification_status: p.verification_status, ...base, ...c },
        { docId: p.source_document_id, page: p.source_page ?? (p.source_ref ? `record ${p.source_ref}` : null), reason: 'Listing without a record reference' });
      if (obs) {
        const oc = coords(obs, sensitive);
        add({
          id: `observation:${obs.id}`, label: `On the ground: ${p.name}, ${obs.observed_on} (that day only)`, value: '', unit: '', period: obs.observed_on, rounding_note: '',
          verification_status: obs.verification_status, ...base, status: obs.attributes?.place_status ?? obs.status ?? '', observed_at: obs.observed_at ?? obs.observed_on,
          photo_ids: sensitive ? '' : (obs.photo_ids ?? []).join('; '), ...oc,
          location_precision: sensitive && obs.location_precision === 'exact' ? 'ward_only' : obs.location_precision ?? base.location_precision,
        }, { doc: visitDoc(obs), page: `visit record ${obs.id}` });
      }
    }
    return places.length;
  };

  const sheetRoads = () => {
    const roads = byCounty(tables.road.filter((r) => areaOk(r)).sort(ord));
    let n = 0;
    for (const road of roads) {
      const refs = new Set(road.project_refs ?? []);
      const wards = (road.ward_ids ?? []).map((w) => wardName.get(w) ?? w).join('; ');
      const base = { facility: road.name, ward: wards, type: 'road', county: road.county_id, location_precision: 'ward_only', lat: '', lon: '' };
      const money = [
        ...tables.budget_line.filter((b) => b.project_ref && refs.has(b.project_ref)).map((b) => ['budget_line', b]),
        ...tables.contract.filter((c) => (c.project_refs ?? []).some((p) => refs.has(p))).map((c) => ['contract', c]),
        ...tables.audit_finding.filter((a) => (a.project_ref && refs.has(a.project_ref)) || (road.audit_refs ?? []).includes(a.id)).map((a) => ['audit_finding', a]),
      ].filter(([, r]) => fyOk(r));
      for (const [t, r] of money) {
        const m = moneyValue(r);
        const label = t === 'budget_line' ? `Budget says: ${road.name}, ${period(r)}, ${measureLabel(r.measure)} (${r.item ?? ''})`
          : t === 'contract' ? `Contract record: ${road.name}, ${r.title}` : `Auditor-General finding (a question to ask, not proof of wrongdoing): ${road.name}, ${r.title}`;
        const out = add({
          id: `${t}:${r.id}`, label: `${nationalLabel(r.money_stream ?? 'county')}: ${label}`, value: m.value ?? '', unit: m.value === null ? '' : 'KES', period: period(r),
          rounding_note: m.value === null ? '' : m.note, verification_status: r.verification_status, ...base,
          budget: t === 'budget_line' && m.value !== null ? m.value : '', contractor: t === 'contract' && !r.contractor_withheld ? r.contractor ?? '' : '',
          status: t === 'contract' ? r.attributes?.progress ?? '' : '',
        }, { docId: r.source_document_id, page: r.source_page });
        if (out) n++;
      }
      const obs = latest(tables.road_condition_observation.filter((o) => o.road_id === road.id));
      if (obs) {
        add({
          id: `road_condition_observation:${obs.id}`, label: `On the ground: ${road.name}, ${obs.observed_on} (that day only)`, value: '', unit: '', period: obs.observed_on, rounding_note: '',
          verification_status: obs.verification_status, ...base, status: obs.grade ?? '', observed_at: obs.observed_at ?? obs.observed_on, photo_ids: (obs.photo_ids ?? []).join('; '),
        }, { doc: visitDoc(obs), page: `visit record ${obs.id}` });
      }
      if (!money.length && !obs) needsSource.push({ id: `road:${road.id}`, label: `Road: ${road.name}`, county: COUNTY_NAME[road.county_id], reason: 'Road identity only: no linked budget line, contract or audit record with a page, and no visit yet' });
    }
    return roads.length;
  };

  // --- computed figures --------------------------------------------------------------------------
  const pctRow = (id, label, a, b, aName, bName, extraNote = '') => {
    const p = percent(moneyValue(a).value, moneyValue(b).value);
    if (p === null) return;
    const pages = [...new Set([a.source_page, b.source_page].filter(Boolean))].join('; ');
    add({
      id, label, value: p, unit: 'percent', period: period(a), verification_status: a.verification_status, county: a.county_id,
      rounding_note: `Computed by this script: ${aName} ${moneyValue(a).value} / ${bName} ${moneyValue(b).value} x 100 (same document, county and year), rounded to 1 decimal place${extraNote}`,
    }, { docId: a.source_document_id, page: pages });
    checks.push(`RECOMPUTED ${label}: ${p}%`);
  };

  function percentRows(lines) {
    const groups = new Map();
    for (const r of lines) {
      const k = [r.county_id, r.ward_id ?? '', period(r), r.source_document_id, r.department ?? '', r.project_ref ?? r.item ?? ''].join('|');
      (groups.get(k) ?? groups.set(k, {}).get(k))[r.measure] = r;
    }
    for (const g of groups.values()) {
      const any = Object.values(g)[0];
      const who = `${areaLabel(any)}, ${period(any)}${any.department ? `, ${any.department}` : ''}`;
      if (g.total_expenditure && g.total_budget) pctRow(`pct:${any.county_id}:${period(any)}:absorption`, `${who}: share of the budget spent (computed)`, g.total_expenditure, g.total_budget, 'spending', 'budget');
      if (g.development_expenditure && g.total_expenditure) pctRow(`pct:${any.county_id}:${period(any)}:dev-share`, `${who}: development share of spending (computed)`, g.development_expenditure, g.total_expenditure, 'development spending', 'total spending');
      if (g.own_source_revenue && g.own_source_revenue_target) pctRow(`pct:${any.county_id}:${period(any)}:osr`, `${who}: own-source revenue raised as a share of target (computed)`, g.own_source_revenue, g.own_source_revenue_target, 'raised', 'target');
      if (g.development && g.total) pctRow(`pct:${hash(any.id)}:dev-of-total`, `${who}: development share of the budget (computed)`, g.development, g.total, 'development', 'total');
      if (g.spent && (g.contract || g.budgeted)) {
        const whole = g.contract ?? g.budgeted;
        pctRow(`pct:${hash(any.id)}:spent`, `${who}: ${any.item ?? 'line'}: spent as a share of the ${g.contract ? 'contract sum' : 'budget'} (computed)`, g.spent, whole, 'spent', g.contract ? 'contract sum' : 'budgeted');
      }
      if (g.compensation && g.total) pctRow(`pct:${hash(any.id)}:wage-share`, `${who}: compensation of employees as a share of the budget (computed)`, g.compensation, g.total, 'compensation', 'total');
      // Checks inside one document: parts against the printed whole.
      if (g.development_expenditure && g.recurrent_expenditure && g.total_expenditure) {
        const sum = sumMoney([moneyValue(g.development_expenditure).value, moneyValue(g.recurrent_expenditure).value]);
        const want = moneyValue(g.total_expenditure).value;
        const diff = Math.abs(sum - want);
        // Parts rounded as printed may differ from the printed whole by one unit of that rounding.
        // Only figures printed in KSh million are rounded by the source; shilling figures must add up exactly.
        const rounded = g.total_expenditure.attributes?.unit_as_published === 'KSh million';
        const unit = rounded ? printedUnit([moneyValue(g.development_expenditure).value, moneyValue(g.recurrent_expenditure).value, want]) : 0;
        const verdict = diff === 0 ? 'MATCH' : diff <= unit ? `MATCH (within the rounding of the printed figures, ${unit} shillings)` : 'MISMATCH';
        checks.push(`${verdict} ${who}: development + recurrent spending = ${sum}; total spending printed ${want}`);
      }
      if (g.compensation && g.operations && g.recurrent) {
        const sum = sumMoney([moneyValue(g.compensation).value, moneyValue(g.operations).value]);
        checks.push(`${sum === moneyValue(g.recurrent).value ? 'MATCH' : 'MISMATCH'} ${who}: compensation + operations = ${sum}; recurrent printed ${moneyValue(g.recurrent).value}`);
      }
      if (g.recurrent && g.development && g.total) {
        const sum = sumMoney([moneyValue(g.recurrent).value, moneyValue(g.development).value]);
        checks.push(`${sum === moneyValue(g.total).value ? 'MATCH' : 'MISMATCH'} ${who}: recurrent + development = ${sum}; total printed ${moneyValue(g.total).value}`);
      }
      const devAbs = any.attributes?.year?.devAbs;
      if (devAbs !== undefined && devAbs !== null) checks.push(`PRINTED ONLY ${who}: development absorption ${devAbs}% is printed by the Controller of Budget; the development budget it divides by is not in the sheet, so it cannot be recomputed here. Quote it with its page, or leave it out.`);
    }
  }

  function totalRows(table, lines, keyOf, labelOf) {
    if (scope.twoCounty) return; // never total across the sheet without --county
    const groups = new Map();
    for (const r of lines) {
      if (moneyValue(r).value === null) continue;
      if (!r.source_document_id || !r.source_page) continue;
      if (r.item === 'County total') continue;
      (groups.get(keyOf(r)) ?? groups.set(keyOf(r), []).get(keyOf(r))).push(r);
    }
    for (const [k, g] of groups) {
      if (g.length < 2) continue;
      if (new Set(g.map((r) => r.county_id)).size !== 1) throw new Error('Internal: a total mixed counties');
      const value = sumMoney(g.map((r) => moneyValue(r).value));
      const pages = [...new Set(g.map((r) => r.source_page))].join('; ');
      add({
        id: `total:${table}:${hash(k)}`, label: labelOf(g[0], g.length), value, unit: 'KES', period: period(g[0]), verification_status: g[0].verification_status, county: g[0].county_id,
        rounding_note: `Sum computed by this script from ${g.length} rows in this sheet (same county, area, year, measure and document); not printed as a total in the source`,
      }, { docId: g[0].source_document_id, page: pages });
      checks.push(`RECOMPUTED ${labelOf(g[0], g.length)}: ${value}`);
      totalsByKey.set(`${table}|${g[0].ward_id ?? ''}|${period(g[0])}|${g[0].measure ?? ''}|${g[0].source_document_id}`, value);
    }
  }
  const totalsByKey = new Map();

  function printedTotalChecks(lines) {
    // Each county's printed ward totals are checked against its own lines only (never across counties).
    for (const [county, ws] of [['nyamira', siteData?.wardspend], ['kisii', siteData?.kisiiWardspend]]) {
      if (!ws?.wardTotals?.length || scope.twoCounty) continue;
      for (const t of ws.wardTotals) {
        if (wardSet && !wardSet.has(t.ward)) continue;
        if (scope.county && scope.county !== county) continue;
        if (scope.fy && t.fy !== scope.fy) continue;
        const got = totalsByKey.get(`budget_line|${t.ward}|${t.fy}|${t.kind}|${county}-${t.sourceId}`);
        const single = lines.filter((r) => r.ward_id === t.ward && period(r) === t.fy && r.measure === t.kind && r.source_document_id === `${county}-${t.sourceId}`);
        const computed = got ?? (single.length === 1 ? moneyValue(single[0]).value : single.length ? sumMoney(single.map((r) => moneyValue(r).value)) : null);
        if (computed === null) continue;
        checks.push(`${computed === t.amount ? 'MATCH' : 'MISMATCH'} ${wardName.get(t.ward) ?? t.ward} ${t.fy} ${t.kind}: lines in the sheet add to ${computed}; the site's ward total file says ${t.amount} (${t.page})`);
      }
    }
    const bs = siteData?.budgetSectors;
    if (bs && (!scope.county || scope.county === 'nyamira') && !wardSet && (!scope.fy || scope.fy === bs.fy)) {
      for (const d of bs.departments) {
        if (d.wageSharePctOfDeptTotal === undefined || d.wageSharePctOfDeptTotal === null) continue;
        const p = percent(d.compensation, d.total);
        const ok = p !== null && Math.round(p) === Math.round(d.wageSharePctOfDeptTotal);
        checks.push(`${ok ? 'MATCH' : 'MISMATCH'} ${d.name} ${bs.fy}: wage share typed in the site file ${d.wageSharePctOfDeptTotal}%; recomputed ${p}% (compensation / total)`);
      }
      if (!scope.twoCounty) {
        const sum = sumMoney(bs.departments.map((d) => d.total));
        checks.push(`${sum === bs.countyTotal.total ? 'MATCH' : 'MISMATCH'} Nyamira ${bs.fy} departmental budget: department totals add to ${sum}; county total printed ${bs.countyTotal.total} (${bs.countyTotal.page})`);
      }
    }
  }

  // --- run the topic -----------------------------------------------------------------------------
  let considered = 0;
  if (scope.twoCounty) rows.push({ ...Object.fromEntries(SHEET_COLUMNS.map((c) => [c, ''])), id: 'warning:two-counties', label: TWO_COUNTY_WARNING });
  switch (scope.topic) {
    case 'budget': considered = sheetBudget(); break;
    case 'ngcdf': considered = sheetNgcdf(); break;
    case 'contracts': considered = sheetContracts(); break;
    case 'audit': considered = sheetAudit(); break;
    case 'facilities': considered = sheetPlaces(); break;
    case 'roads': considered = sheetRoads(); break;
    case 'budget-vs-ground': considered = sheetPlaces() + sheetRoads(); break;
    default: break;
  }

  // Kisii first, then Nyamira; each county's rows stay together (computed rows follow their county).
  const rank = (r) => (r.id.startsWith('warning:') ? -1 : r.county === 'Kisii' ? 0 : r.county === 'Nyamira' ? 1 : 2);
  rows.sort((a, b) => rank(a) - rank(b));

  // --- parity and coverage notes -------------------------------------------------------------------
  const counties = scope.county ? [scope.county] : COUNTIES;
  const notes = [];
  if (scope.twoCounty) notes.push(`WARNING ${TWO_COUNTY_WARNING}`);
  for (const c of counties) {
    const n = rows.filter((r) => r.county === COUNTY_NAME[c]).length;
    if (!n) notes.push(`NO DATA ${COUNTY_NAME[c]}: no ${scope.topic} rows with a source and page in this scope${scope.topic === 'ngcdf' && c === 'kisii' ? ' (Kisii NG-CDF has not been collected yet: "Not yet collected". Do not fill it from memory or from Nyamira figures)' : ''}.`);
  }
  if (['facilities', 'roads', 'budget-vs-ground'].includes(scope.topic)) {
    const ground = tables.observation.length + tables.road_condition_observation.length;
    if (!ground) notes.push('NO GROUND VISITS yet in the data: status, observed_at and photo_ids are empty. Empty means "not yet visited", never "not done".');
    notes.push('Places have no confirmed project links yet, so a place row shows no budget; only roads link to money through their project ids.');
  }
  if (rows.some((r) => /^National money/.test(r.label))) notes.push('NATIONAL MONEY rows (NG-CDF, NGAAF, national agencies) are labelled as such. Show them apart from county money and never add them to it.');

  // --- sources ---------------------------------------------------------------------------------
  const sources = [...usedDocs.values()].map((u) => ({
    id: u.doc.id, title: u.doc.title, issuer: u.doc.issuer ?? '', url: u.doc.url ?? '', tables: [...u.tables], pages: [...u.pages],
    levels: [...u.levels].filter(Boolean),
  }));

  return { scope, rows, needsSource, checks: [...notes, ...checks], sources, considered };
}

// ---------------------------------------------------------------------------------------------
// Writers

function csvCell(v) {
  if (v === null || v === undefined) return '';
  let s = String(v);
  if (typeof v !== 'number' && /^[=+\-@]/.test(s)) s = `'${s}`; // keep spreadsheet formulas out
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** CSV with a header row; a UTF-8 byte order mark so Excel reads the text correctly. */
export function toCsv(rows, columns) {
  return `\ufeff${[columns.join(','), ...rows.map((r) => columns.map((c) => csvCell(r[c])).join(','))].join('\r\n')}\r\n`;
}

export function sourcesMarkdown(result) {
  const { scope, sources } = result;
  const lines = [
    `# Sources: ${scope.slug}`,
    '',
    'Paste the list below into the video description under "Sources". One line per document: title, table, pages, link, verification level.',
    '',
    'Sources',
  ];
  for (const s of sources) {
    const tables = s.tables.length ? ` ${s.tables.join(', ')}.` : '';
    const pages = s.pages.length ? ` Pages: ${s.pages.join('; ')}.` : '';
    const levels = s.levels.map((l) => VERIFICATION_LABEL[l] ?? l).join(', ');
    lines.push(`- ${s.title}${s.issuer ? ` (${s.issuer})` : ''}.${tables}${pages}${s.url ? ` ${s.url}` : ' (no public link recorded)'}${levels ? ` Verification: ${levels}.` : ''}`);
  }
  if (!sources.length) lines.push('- (no rows with a source and page in this scope)');
  lines.push('', 'Verification levels: Official record = in a government document; Auditor-General finding = the Auditor-General said so; Ground verified = we went there (dated photo and GPS); Unverified = someone told us.');
  if (scope.twoCounty) lines.push('', 'Kisii and Nyamira are shown side by side, each from its own source; they are not added together or ranked.');
  if (result.rows.some((r) => /^National money/.test(r.label))) lines.push('', 'NG-CDF and NGAAF are national money, shown apart from county money.');
  return `${lines.join('\n')}\n`;
}

export function checksText(result, { generatedAt = new Date().toISOString(), sourceMode = 'site JSON' } = {}) {
  const { scope, rows, needsSource, checks } = result;
  const dataRows = rows.filter((r) => !r.id.startsWith('warning:'));
  const head = [
    `Episode data sheet checks: ${scope.slug}`,
    `Generated ${generatedAt} from ${sourceMode}.`,
    `Scope: topic ${scope.topic}; county ${scope.county ?? 'both (listed separately)'}${scope.constituency ? `; constituency ${scope.constituency.name}` : ''}${scope.ward ? `; ward ${scope.ward.name}` : ''}${scope.fy ? `; FY ${scope.fy}` : ''}.`,
    `Rows in the sheet: ${dataRows.length} (computed: ${dataRows.filter((r) => /^(pct|total):/.test(r.id)).length}). Needs a source first: ${needsSource.length}.`,
    'Stop and ask the owner about any MISMATCH before a figure goes on screen.',
    '',
  ];
  const mismatches = checks.filter((c) => c.startsWith('MISMATCH')).length;
  head.push(`Mismatches: ${mismatches}`, '');
  return `${[...head, ...checks].join('\n')}\n`;
}
