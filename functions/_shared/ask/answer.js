// Deterministic answer templates for the internal civic assistant. Every sentence is built from database rows;
// nothing is estimated. Facts sit side by side: no blame, no ranking, and Kisii and Nyamira are never added
// together unless the rows share one source document and one financial year.
import { wardRegister } from '../civic.generated.js';
import { CATEGORIES } from './parse.js';

export const NEUTRALITY_LINE = 'Election period (to August 2027): Gusii Daily is non-partisan. We report public records, not candidates\' claims, and we do not rank or characterise people.';
export const POLITICIAN_REFUSAL = 'I cannot rank, rate or characterise politicians, office holders or candidates. I can show the public records for a ward, constituency or county (county budget, NG-CDF, NGAAF, contracts, audit findings), each with its source document.';
export const NO_RECORD = 'No record found';
const LIST_MAX = 8;

const countyName = (id) => (id ? `${wardRegister.counties[id] || id} County` : 'county not given');
const wardName = (slug) => wardRegister.wards.find((w) => w.slug === slug)?.name || slug;
const constituencyName = (code) => wardRegister.constituencies.find((c) => c.code === code)?.name || code;
const level = (v) => `[${v || 'UNVERIFIED'}]`;
const page = (p) => (p ? `, ${/^p/i.test(String(p)) ? p : `p. ${p}`}` : '');

export function kes(n) {
  if (n === null || n === undefined || n === '') return 'amount not given';
  const x = Number(n);
  if (!Number.isFinite(x)) return 'amount not given';
  return `KES ${Math.round(x).toLocaleString('en-US')}`;
}

export function describeArea(f = {}) {
  const parts = [];
  if (f.ward) parts.push(`${wardName(f.ward)} ward`);
  else if (f.constituency) parts.push(`${constituencyName(f.constituency)} constituency`);
  if (f.county) parts.push(countyName(f.county));
  else if (f.ward || f.constituency) {
    const c = f.ward ? wardRegister.wards.find((w) => w.slug === f.ward)?.county : wardRegister.constituencies.find((x) => x.code === f.constituency)?.county;
    if (c) parts.push(countyName(c));
  }
  let s = parts.length ? parts.join(', ') : 'Kisii and Nyamira (each county on its own)';
  if (f.financial_year) s += `, financial year ${f.financial_year}`;
  return s;
}

const groupBy = (rows, keyFn) => {
  const m = new Map();
  for (const r of rows) {
    const k = keyFn(r);
    if (!m.has(k)) m.set(k, []);
    m.get(k).push(r);
  }
  return m;
};

/**
 * Whether a set of money rows may be added together. Never across money streams, years, documents or measures,
 * and never Kisii with Nyamira unless every row shares one source document and one financial year.
 * Returns { ok, total?, reason? }.
 */
export function sumIfAllowed(rows) {
  if (!rows.length) return { ok: false, reason: 'no rows' };
  const distinct = (key) => new Set(rows.map((r) => r[key] ?? null));
  if (rows.some((r) => !Number.isFinite(Number(r.amount_kes)) || r.amount_kes === null)) return { ok: false, reason: 'some rows have no amount' };
  const counties = distinct('county_id');
  const sources = distinct('source_document_id');
  const years = distinct('financial_year');
  if (counties.size > 1 && (sources.size > 1 || years.size > 1)) {
    return { ok: false, reason: 'Kisii and Nyamira are never added together unless the rows share one source document and one financial year' };
  }
  if (distinct('money_stream').size > 1) return { ok: false, reason: 'county money, NG-CDF and NGAAF are different money streams and are never added together' };
  if (years.size > 1) return { ok: false, reason: 'the rows are from different financial years' };
  if (sources.size > 1 || sources.has(null)) return { ok: false, reason: 'the rows come from different source documents, which describe different stages (budget, contract, spending)' };
  if (distinct('measure').size > 1) return { ok: false, reason: 'the rows are different measures (for example budgeted and spent)' };
  return { ok: true, total: rows.reduce((a, r) => a + Number(r.amount_kes), 0) };
}

function more(rows) {
  return rows.length > LIST_MAX ? [`- ... and ${rows.length - LIST_MAX} more rows on record.`] : [];
}

function totalLine(rows, f, notes) {
  if (!f.wants_total) return [];
  const s = sumIfAllowed(rows);
  if (s.ok) return [`Added together (one document, one year, one measure, one county): ${kes(s.total)}. Check the document for sub-totals before quoting.`];
  notes.push(`Not added together: ${s.reason}.`);
  return [];
}

function placesAnswer(rows, f, notes) {
  const cat = f.category ? (CATEGORIES[f.category]?.place || f.category).toLowerCase() : null;
  const lines = [];
  const byCounty = groupBy(rows, (r) => r.county_id || '');
  for (const [county, list] of byCounty) {
    const atLimit = list.length >= 100 ? 'at least ' : '';
    lines.push(`${countyName(county)}: ${atLimit}${list.length} ${cat ? `${cat} ` : ''}place${list.length === 1 ? '' : 's'} on record.`);
    const levels = [...groupBy(list, (r) => r.verification_status || 'UNVERIFIED')].map(([k, v]) => `${k} ${v.length}`).join(', ');
    lines.push(`By verification level: ${levels}.`);
    for (const r of list.slice(0, LIST_MAX)) {
      const where = r.ward_id ? `${wardName(r.ward_id)} ward` : 'ward not recorded';
      const pin = r.location_precision === 'exact' && r.lat !== null && r.lat !== undefined ? '' : ' (no public map point)';
      lines.push(`- ${r.name}, ${where}${pin} ${level(r.verification_status)}`);
    }
    lines.push(...more(list));
  }
  if (byCounty.size > 1) notes.push('Kisii and Nyamira are counted separately and not added or ranked.');
  return lines;
}

function budgetAnswer(list, f, notes) {
  const lines = ['County budget (county money; NG-CDF and NGAAF are separate).'];
  const groups = groupBy(list, (r) => [r.county_id, r.financial_year, r.source_document_id, r.measure].join('|'));
  for (const g of groups.values()) {
    const r0 = g[0];
    lines.push(`${countyName(r0.county_id)}, ${r0.financial_year || 'year not given'}, ${r0.measure || 'measure not given'}, from ${r0.source_title || r0.source_document_id || 'an unnamed source'}:`);
    for (const r of g.slice(0, LIST_MAX)) {
      const what = [r.department, r.item].filter(Boolean).join(': ') || 'line';
      const where = r.ward_id ? ` (${wardName(r.ward_id)} ward)` : '';
      lines.push(`- ${what}${where}: ${kes(r.amount_kes)}${page(r.source_page)} ${level(r.verification_status)}`);
    }
    lines.push(...more(g));
    lines.push(...totalLine(g, f, notes));
  }
  if (new Set(list.map((r) => r.county_id)).size > 1) notes.push('Kisii and Nyamira are listed side by side, never added or ranked.');
  return lines;
}

function ngcdfAnswer(rows, f) {
  const lines = ['NG-CDF is national money, shown apart from county budgets.'];
  const groups = groupBy(rows, (r) => `${r.constituency_id}|${r.financial_year}`);
  for (const g of groups.values()) {
    lines.push(`${constituencyName(g[0].constituency_id)} constituency, ${g[0].financial_year || 'year not given'}:`);
    for (const r of g.slice(0, LIST_MAX)) {
      const label = r.record === 'allocation' ? `Allocation (${r.detail || 'kind not given'})` : `Project: ${r.detail || 'name not given'}`;
      lines.push(`- ${label}: ${kes(r.amount_kes)}${page(r.source_page)} ${level(r.verification_status)}`);
    }
    lines.push(...more(g));
  }
  return lines;
}

function ngaafAnswer(list, f, notes) {
  const lines = ['NGAAF is national money, shown apart from county budgets. These are per-document totals from the database view.'];
  for (const r of list.slice(0, LIST_MAX)) {
    lines.push(`- ${countyName(r.county_id)}, ${r.financial_year || 'year not given'}: ${kes(r.amount_kes)} across ${r.lines} line${Number(r.lines) === 1 ? '' : 's'}, from ${r.source_title || r.source_document_id} [level per line in the document]`);
  }
  lines.push(...more(list));
  if (new Set(list.map((r) => r.county_id)).size > 1) notes.push('Kisii and Nyamira are listed side by side, never added or ranked.');
  return lines;
}

function contractsAnswer(list) {
  const lines = ['Contracts and awards on record:'];
  for (const r of list.slice(0, LIST_MAX)) {
    const amount = r.amount_kes !== null && r.amount_kes !== undefined ? kes(r.amount_kes) : (r.amount_label || 'amount not given');
    lines.push(`- ${r.title || 'untitled'} (${r.agency || 'agency not given'}, ${r.money_stream}, ${r.financial_year || 'year not given'}): ${amount}${page(r.source_page)} ${level(r.verification_status)}`);
  }
  lines.push(...more(list));
  return lines;
}

function auditAnswer(rows) {
  const lines = ['Auditor-General findings are questions to ask, each with its source. They are not conclusions about any person.'];
  for (const r of rows.slice(0, LIST_MAX)) {
    const amount = r.amount_kes !== null && r.amount_kes !== undefined ? ` (${kes(r.amount_kes)})` : '';
    lines.push(`- ${r.financial_year || 'year not given'}, ${r.entity || 'entity not given'}: ${r.title}${amount}${page(r.source_page)} ${level(r.verification_status)}`);
  }
  lines.push(...more(rows));
  return lines;
}

function groundAnswer(obj) {
  if (!obj || !obj.subject) return null;
  const s = obj.subject;
  const lines = [`${s.kind === 'road' ? 'Road' : 'Place'}: ${s.name} (${s.id}), ${countyName(s.county_id)}.`];
  lines.push('Official record:');
  if (!obj.official_records?.length) lines.push('- No official record is linked to this place yet.');
  for (const r of (obj.official_records || []).slice(0, LIST_MAX)) {
    lines.push(`- ${r.title || r.table} (${r.money_stream}, ${r.financial_year || 'year not given'}, ${r.measure || 'measure not given'}): ${kes(r.amount_kes)}, ${r.source_title || r.source_document_id}${page(r.page)} ${level(r.verification_status)}`);
  }
  const g = obj.latest_ground_observation;
  lines.push('Latest ground observation:');
  if (!g) lines.push('- No reviewed ground observation on record. Nobody from Gusii Daily has a reviewed visit here yet.');
  else {
    const state = [g.place_status && `found ${g.place_status}`, g.status && `status ${g.status}`, g.grade && `road grade ${g.grade}`, g.condition && `condition ${g.condition}`].filter(Boolean).join(', ') || 'no status recorded';
    const photos = Array.isArray(g.photo_ids) ? g.photo_ids.length : 0;
    lines.push(`- Observed on ${g.observed_on}: ${state}; ${photos} reviewed photo${photos === 1 ? '' : 's'} ${level(g.verification_status)}`);
  }
  lines.push('These are shown side by side. No conclusion is drawn from any difference between them.');
  return lines;
}

function textAnswer(rows) {
  if (!rows.length) return null;
  const lines = ['Related passages from source documents (text, not figures to quote without checking):'];
  for (const r of rows.slice(0, 5)) {
    const snippet = String(r.chunk || '').replace(/\s+/g, ' ').slice(0, 280);
    lines.push(`- "${snippet}" (${r.table_name}:${r.row_id}${page(r.source_page)}) ${level(r.verification_status)}`);
  }
  return lines;
}

/**
 * Narrows rows that the SQL cannot filter by topic or county: budget lines and contracts by category words, NG-CDF
 * rows by the county of their constituency. Returns { rows, notes }.
 */
export function narrowRows(intent, rows, f = {}) {
  const notes = [];
  let list = rows;
  const re = f.category && CATEGORIES[f.category] ? CATEGORIES[f.category].text : null;
  if (re && intent === 'budget') {
    list = list.filter((r) => re.test(`${r.department || ''} ${r.item || ''}`));
    notes.push(`Budget lines narrowed to departments or items that mention ${f.category.replace('_', ' ')}.`);
  }
  if (re && intent === 'contracts') {
    list = list.filter((r) => re.test(`${r.title || ''} ${r.agency || ''} ${r.classification || ''}`));
    notes.push(`Contracts narrowed to titles or agencies that mention ${f.category.replace('_', ' ')}.`);
  }
  if (intent === 'ngcdf' && f.county && !f.constituency) {
    const codes = new Set(wardRegister.constituencies.filter((c) => c.county === f.county).map((c) => c.code));
    list = list.filter((r) => codes.has(r.constituency_id));
  }
  if (intent === 'ngaaf') list = list.filter((r) => r.money_stream === 'ngaaf');
  return { rows: list, notes };
}

const TEMPLATES = {
  places: placesAnswer,
  budget: budgetAnswer,
  ngcdf: ngcdfAnswer,
  ngaaf: ngaafAnswer,
  contracts: contractsAnswer,
  audit: auditAnswer,
};

/** Builds the answer text from rows. Returns { text, notes, found }. */
export function composeAnswer(intent, rows, filters = {}) {
  const notes = [];
  let lines = null;
  if (intent === 'budget_vs_ground') lines = groundAnswer(rows[0]?.budget_vs_ground ?? rows[0]);
  else if (intent === 'text') lines = textAnswer(rows);
  else if (TEMPLATES[intent] && rows.length) lines = TEMPLATES[intent](rows, filters, notes);
  if (!lines || !lines.length) {
    return { text: `${NO_RECORD} for ${describeArea(filters)}. The assistant does not guess; check the filters or ask an editor.`, notes, found: false };
  }
  const head = intent === 'budget_vs_ground' ? [] : [`For ${describeArea(filters)}:`];
  return { text: [...head, ...lines].join('\n'), notes, found: true };
}

// Numbers as written in text: 1,234,567 or 12.5 or 2025. Commas are dropped so "1,234" and "1234" are the same fact.
export function numbersIn(text) {
  return (String(text).match(/\d[\d,]*(?:\.\d+)?/g) || []).map((n) => n.replace(/,/g, '').replace(/\.0+$/, '')).filter(Boolean);
}

const BLAME = /\b(stole|stolen|steal|theft|thief|thieves|corrupt|corruption|embezzl\w*|looted|loot|fraud\w*|lied|liars?|failed|failure|negligen\w*|incompetent|scandal\w*|misappropriat\w*|blame\w*)\b/i;

/**
 * Accepts a model's rephrasing only when every number in it appears in the template answer or the rows, it uses no
 * blame words the template did not use, and it is not empty. Otherwise the template stands.
 */
export function guardPhrasing(phrased, template, rows) {
  if (typeof phrased !== 'string' || !phrased.trim() || phrased.length > 4 * template.length + 400) return { text: template, used: false, reason: 'empty or too long' };
  const allowed = new Set([...numbersIn(template), ...numbersIn(JSON.stringify(rows))]);
  const stray = numbersIn(phrased).filter((n) => !allowed.has(n));
  if (stray.length) return { text: template, used: false, reason: `numbers not in the rows: ${stray.slice(0, 5).join(', ')}` };
  if (BLAME.test(phrased) && !BLAME.test(template)) return { text: template, used: false, reason: 'blame wording' };
  return { text: phrased.trim(), used: true };
}
