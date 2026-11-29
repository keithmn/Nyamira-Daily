// The Calendar layer (decision #156; brief 5.1, build item 19). One list of upcoming dated items, built from real
// sources only: assembly sittings and public participation notices where the source states a date, the county
// budget timetable (Public Finance Management Act), the IEBC election dates (as the press reports the gazette
// notice) and entries in src/data/living/calendar.json (market days, and ceremonies the Knowledge Council approved).
// A date is never inferred and a venue is never guessed. Every item carries one domain from src/lib/domains.js.
import assemblyData from '../data/living/assembly.json' with { type: 'json' };
import calendarData from '../data/living/calendar.json' with { type: 'json' };
import budgetSteps from '../data/budget-steps.js';
import register from '../data/ward-register.json' with { type: 'json' };
import { counties, countyBySlug } from '../county.js';
import { electionPeriod } from '../config.js';
import { byId } from './domains.js';

export const KINDS = {
  sitting: { label: 'Assembly sitting', domain: 'governance' },
  participation: { label: 'Public participation', domain: 'governance' },
  budget: { label: 'Budget deadline', domain: 'money' },
  election: { label: 'Election', domain: 'governance' },
  market: { label: 'Market day', domain: 'economy' },
  ceremony: { label: 'Ceremony', domain: 'people-culture' },
};
const EVIDENCE = new Set(['verified', 'audit', 'official', 'unverified']);
const iso = /^\d{4}-\d{2}-\d{2}$/;
const httpUrl = /^https?:\/\/[^\s]+$/;
const COUNTY_SLUGS = new Set(counties.map((c) => c.slug));
const WARDS = new Map(register.wards.map((w) => [w.slug, w]));
export const NOT_STATED = 'Date not stated in the listing';

const validIso = (s) => iso.test(s) && new Date(`${s}T00:00:00Z`).toISOString().slice(0, 10) === s;

export function validateCalendar(d) {
  const errors = [];
  if (d?.schema !== 1) errors.push('schema must be 1');
  const seen = new Set();
  (d?.items ?? []).forEach((it, i) => {
    const at = `items[${i}]`;
    for (const k of ['id', 'title', 'kind', 'county', 'source', 'source_url', 'evidence']) if (!it[k]) errors.push(`${at}: missing ${k}`);
    if (it.id && seen.has(it.id)) errors.push(`${at}: duplicate id ${it.id}`);
    seen.add(it.id);
    if (it.kind && !['market', 'ceremony'].includes(it.kind)) errors.push(`${at}: kind must be market or ceremony here`);
    if (it.county && !COUNTY_SLUGS.has(it.county)) errors.push(`${at}: unknown county ${it.county}`);
    if (it.ward && !WARDS.has(it.ward)) errors.push(`${at}: unknown ward ${it.ward}`);
    if (it.ward && WARDS.get(it.ward) && WARDS.get(it.ward).county !== it.county) errors.push(`${at}: ward ${it.ward} is not in ${it.county}`);
    if (it.source_url && !httpUrl.test(it.source_url)) errors.push(`${at}: source_url must start with http`);
    if (it.evidence && !EVIDENCE.has(it.evidence)) errors.push(`${at}: unknown evidence label ${it.evidence}`);
    const start = it.date ?? it.start;
    if (!start || !validIso(start)) errors.push(`${at}: a real date (date, or start and end) as YYYY-MM-DD is required`);
    if (it.date && (it.start || it.end)) errors.push(`${at}: use date, or start and end, not both`);
    if (it.start && (!it.end || !validIso(it.end) || it.end < it.start)) errors.push(`${at}: end must be a date on or after start`);
    if (it.kind === 'ceremony' && !it.council_approved_ref) errors.push(`${at}: a ceremony needs council_approved_ref`);
  });
  return errors;
}
const problems = validateCalendar(calendarData);
if (problems.length) throw new Error('src/data/living/calendar.json: ' + problems.join('; '));

// "Kisii County", "Nyamira County" or "Kisii and Nyamira counties": never "the county" on its own.
export function countyLabel(county) {
  if (county === 'both') return [...counties].sort((a, b) => a.name.localeCompare(b.name)).map((c) => c.name).join(' and ') + ' counties';
  return countyBySlug[county]?.countyName ?? 'Unknown county';
}
export const wardLabel = (ward) => (WARDS.has(ward) ? `${WARDS.get(ward).name} Ward` : null);
export const placeLabel = (it) => [it.ward ? wardLabel(it.ward) : null, countyLabel(it.county)].filter(Boolean).join(', ');

function make(o) {
  const kind = KINDS[o.kind];
  return {
    id: o.id, title: o.title, kind: o.kind, kindLabel: kind.label,
    date: o.date ?? null, end: o.end ?? null, dateStated: Boolean(o.date),
    toConfirm: Boolean(o.toConfirm), note: o.note ?? null, venue: o.venue ?? null,
    county: o.county, ward: o.ward ?? null,
    domain: kind.domain, domainLabel: byId[kind.domain].label,
    source: o.source, sourceUrl: o.sourceUrl, evidence: o.evidence,
  };
}

const addDays = (s, n) => new Date(Date.parse(`${s}T00:00:00Z`) + n * 86400000).toISOString().slice(0, 10);

// (a) assembly: the watcher's participation alerts (title date, venue only if written), and order papers whose title
// states a date that is still ahead
function fromAssembly(data, today) {
  const out = [];
  const name = (c) => countyBySlug[c]?.assembly ?? 'County assembly';
  const alertDocs = new Set();
  for (const a of data.alerts ?? []) {
    alertDocs.add(a.doc);
    out.push(make({
      id: `participation-${a.doc}`, kind: 'participation', title: a.title, date: a.sitting_date, county: a.county,
      venue: a.venue, note: a.sitting_date ? null : NOT_STATED, source: `${name(a.county)} website`, sourceUrl: a.page || a.url, evidence: 'official',
    }));
  }
  for (const d of data.documents ?? []) {
    if (alertDocs.has(d.id) || !d.date || d.date < today) continue;
    if (d.type !== 'order-paper') continue;
    out.push(make({ id: `sitting-${d.id}`, kind: 'sitting', title: d.title, date: d.date, county: d.county, source: `${name(d.county)} website`, sourceUrl: d.page || d.url, evidence: 'official' }));
  }
  return out;
}

// (b) the budget timetable: the next time each statutory deadline falls on or after today. The Act binds every county.
function fromBudget(steps, today) {
  const y = Number(today.slice(0, 4));
  return steps.map((s) => {
    const at = (yr) => `${yr}-${String(s.m).padStart(2, '0')}-${String(s.d).padStart(2, '0')}`;
    const date = at(y) >= today ? at(y) : at(y + 1);
    return make({
      id: `budget-${s.m}-${s.d}-${date.slice(0, 4)}`, kind: 'budget', title: `${s.what}: legal deadline`, note: s.note, date, county: 'both',
      source: 'Public Finance Management Act, 2012', sourceUrl: '/counties/nyamira/money/2025-26/#key-dates', evidence: 'official',
    });
  });
}

// (c) IEBC: as the press reports the gazette notice; the elections page carries the same dates and the same caution
function fromElection(ep) {
  const src = { source: 'IEBC notice as reported by Citizen Digital and Capital FM', sourceUrl: '/counties/government/elections/', evidence: 'official', county: 'both', toConfirm: true };
  return [
    make({ ...src, id: 'election-campaign-period', kind: 'election', title: 'Campaign period for the General Election', date: '2027-05-29', end: addDays(ep.electionDate, -3), note: 'Campaigning starts only when the IEBC registers a candidate, and not before 29 May 2027.' }),
    make({ ...src, id: 'election-day', kind: 'election', title: 'General Election day', date: ep.electionDate, note: 'Press-reported date: check iebc.or.ke before relying on it.' }),
  ];
}

// (d) the data file: market days, and ceremonies only with the Knowledge Council's approval reference
function fromFile(d) {
  return (d.items ?? [])
    .filter((it) => it.kind !== 'ceremony' || it.council_approved_ref)
    .map((it) => make({ id: `${it.kind}-${it.id}`, kind: it.kind, title: it.title, date: it.date ?? it.start, end: it.end ?? null, county: it.county, ward: it.ward, source: it.source, sourceUrl: it.source_url, evidence: it.evidence }));
}

const lastDay = (it) => it.end ?? it.date;
// Dated items still ahead (today counts; a range counts until its last day), soonest first; undated notices last.
export function buildCalendar({ today = new Date().toISOString().slice(0, 10), assembly = assemblyData, steps = budgetSteps, file = calendarData, election = electionPeriod } = {}) {
  const all = [...fromAssembly(assembly, today), ...fromBudget(steps, today), ...fromElection(election), ...fromFile(file)];
  const ahead = all.filter((it) => (it.date ? lastDay(it) >= today : true));
  return ahead.sort((a, b) => (a.date ?? '9999').localeCompare(b.date ?? '9999') || a.id.localeCompare(b.id));
}

export const upcoming = (n = 5, opts) => buildCalendar(opts).slice(0, n);

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export function groupByMonth(items) {
  const groups = [];
  for (const it of items) {
    const key = it.date ? it.date.slice(0, 7) : 'undated';
    let g = groups.find((x) => x.key === key);
    if (!g) {
      g = { key, label: key === 'undated' ? NOT_STATED : `${MONTHS[Number(key.slice(5)) - 1]} ${key.slice(0, 4)}`, items: [] };
      groups.push(g);
    }
    g.items.push(it);
  }
  return groups;
}

// "10 August 2027", "29 May to 7 August 2027"
const long = (s) => `${Number(s.slice(8))} ${MONTHS[Number(s.slice(5, 7)) - 1]} ${s.slice(0, 4)}`;
export function dateText(it) {
  if (!it.date) return NOT_STATED;
  const sameYear = it.end && it.end.slice(0, 4) === it.date.slice(0, 4);
  const base = it.end && it.end !== it.date
    ? (sameYear ? `${Number(it.date.slice(8))} ${MONTHS[Number(it.date.slice(5, 7)) - 1]} to ${long(it.end)}` : `${long(it.date)} to ${long(it.end)}`)
    : long(it.date);
  return it.toConfirm ? `${base} (date to confirm)` : base;
}

// ---- iCalendar (RFC 5545), built from the same list ------------------------------------------------------
const esc = (s) => String(s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
// Fold at 75 octets, continuing with a space; never split a multi-byte character
export function fold(line) {
  const enc = new TextEncoder();
  if (enc.encode(line).length <= 75) return line;
  const parts = [];
  let cur = '';
  let size = 0;
  let limit = 75;
  for (const ch of line) {
    const n = enc.encode(ch).length;
    if (size + n > limit) { parts.push(cur); cur = ''; size = 0; limit = 74; }
    cur += ch; size += n;
  }
  parts.push(cur);
  return parts.join('\r\n ');
}
const compact = (s) => s.replaceAll('-', '');
export function toIcs(items, { now = new Date(), host = 'gusiidaily.org', origin = `https://${host}` } = {}) {
  const stamp = now.toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
  const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Gusii Daily//Calendar//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'X-WR-CALNAME:Gusii Daily: dates to know'];
  for (const it of items.filter((x) => x.date)) {
    const last = it.end && it.end > it.date ? it.end : it.date;
    const url = it.sourceUrl.startsWith('/') ? origin + it.sourceUrl : it.sourceUrl;
    const desc = [`${it.kindLabel}. ${placeLabel(it)}.`, it.note, it.venue ? `Venue: ${it.venue}` : null, it.toConfirm ? 'Date to confirm with the source.' : null, `Source: ${it.source}. Evidence: ${it.evidence === 'official' ? 'official claim' : it.evidence}.`].filter(Boolean).join(' ');
    L.push('BEGIN:VEVENT', `UID:${it.id}@${host}`, `DTSTAMP:${stamp}`, `DTSTART;VALUE=DATE:${compact(it.date)}`, `DTEND;VALUE=DATE:${compact(addDays(last, 1))}`,
      `SUMMARY:${esc(it.title + (it.toConfirm ? ' (date to confirm)' : ''))}`, `DESCRIPTION:${esc(desc)}`, `LOCATION:${esc(placeLabel(it))}`, `URL:${url}`, 'TRANSP:TRANSPARENT', 'END:VEVENT');
  }
  L.push('END:VCALENDAR');
  return L.map(fold).join('\r\n') + '\r\n';
}
