// County assembly documents (decision #138): what the Kisii and Nyamira county assemblies post on their own
// websites (order papers, Hansard, votes and proceedings, bills, public participation notices, committee reports),
// recorded by scripts/assembly/watch.mjs into src/data/living/assembly.json. Each row is a link to the assembly's
// own document with the title and dates exactly as the assembly gives them; nothing is downloaded or summarised.
// A bad entry fails the build, like the other living files.
import { counties } from '../county.js';

export const TYPES = {
  'order-paper': 'Order paper',
  hansard: 'Hansard',
  'votes-proceedings': 'Votes and proceedings',
  bill: 'Bill',
  'public-participation': 'Public participation',
  'committee-report': 'Committee report',
};
// first_run: when the watcher first ran. Everything found then is the backlog, not news.
const COUNTY_SLUGS = new Set(counties.map((c) => c.slug));
const iso = /^\d{4}-\d{2}-\d{2}$/;
const isoTime = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/;
const httpUrl = /^https?:\/\/[^\s]+$/;

export function validateAssembly(d) {
  const errors = [];
  if (d?.schema !== 1) errors.push('schema must be 1');
  const seen = new Set();
  (d?.documents ?? []).forEach((doc, i) => {
    const at = `documents[${i}]`;
    for (const k of ['id', 'county', 'type', 'title', 'url', 'source', 'first_seen', 'evidence']) if (!doc[k]) errors.push(`${at}: missing ${k}`);
    if (doc.id && seen.has(doc.id)) errors.push(`${at}: duplicate id ${doc.id}`);
    seen.add(doc.id);
    if (doc.county && !COUNTY_SLUGS.has(doc.county)) errors.push(`${at}: unknown county ${doc.county}`);
    if (doc.type && !TYPES[doc.type]) errors.push(`${at}: unknown type ${doc.type}`);
    if (doc.url && !httpUrl.test(doc.url)) errors.push(`${at}: url must start with http`);
    for (const k of ['date', 'uploaded']) if (doc[k] != null && !iso.test(doc[k])) errors.push(`${at}: ${k} must be YYYY-MM-DD or null`);
    for (const k of ['first_seen', 'last_seen']) if (doc[k] && !isoTime.test(doc[k])) errors.push(`${at}: ${k} must be an ISO date and time`);
    if (doc.evidence && doc.evidence !== 'official') errors.push(`${at}: evidence must be official (the assembly's own document)`);
  });
  (d?.alerts ?? []).forEach((a, i) => {
    const at = `alerts[${i}]`;
    for (const k of ['doc', 'county', 'title', 'url', 'evidence']) if (!a[k]) errors.push(`${at}: missing ${k}`);
    if (a.doc && !seen.has(a.doc)) errors.push(`${at}: unknown document ${a.doc}`);
    if (a.sitting_date != null && !iso.test(a.sitting_date)) errors.push(`${at}: sitting_date must be YYYY-MM-DD or null`);
    if (a.evidence && a.evidence !== 'official') errors.push(`${at}: evidence must be official`);
  });
  (d?.checks ?? []).forEach((c, i) => {
    const at = `checks[${i}]`;
    for (const k of ['county', 'source', 'url', 'at']) if (!c[k]) errors.push(`${at}: missing ${k}`);
    if (typeof c.ok !== 'boolean') errors.push(`${at}: ok must be true or false`);
  });
  return errors;
}

// --- reading dates from a title, as the assembly wrote it ---------------------------------------------
const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
// Common misspellings seen on the assembly sites ("Septmember")
const monthOf = (w) => {
  const s = w.toLowerCase();
  if (s.startsWith('septm')) return 9;
  const i = MONTHS.findIndex((m) => s === m || (s.length >= 3 && m.startsWith(s)));
  return i < 0 ? null : i + 1;
};
const pad = (n) => String(n).padStart(2, '0');
// "January 25 2026 at 10.00am", "Monday 17th November 2025", "Order Paper Wednesday 21 February 2024 - 0900 hrs".
// Returns YYYY-MM-DD, or null when the title does not state a full date. Never guesses a missing year.
export function dateInTitle(title) {
  const t = String(title ?? '').replace(/&[a-z#0-9]+;/gi, ' ');
  const word = '([A-Za-z]{3,10})';
  const day = '(\\d{1,2})(?:st|nd|rd|th)?';
  const year = '((?:19|20)\\d{2})';
  const tries = [
    [new RegExp(`${day}\\s*(?:of\\s+)?${word},?\\s+${year}`), (m) => [m[3], monthOf(m[2]), m[1]]],
    [new RegExp(`${word}\\s+${day},?\\s+${year}`), (m) => [m[3], monthOf(m[1]), m[2]]],
  ];
  for (const [re, pick] of tries) {
    const m = t.match(re);
    if (!m) continue;
    const [y, mo, d] = pick(m);
    if (!mo || +d < 1 || +d > 31) continue;
    const out = `${y}-${pad(mo)}-${pad(+d)}`;
    const check = new Date(`${out}T00:00:00Z`);
    if (check.getUTCMonth() + 1 === mo) return out;
  }
  return null;
}

// A public participation notice is about a sitting the public can attend or write to (not a tender or a job advert
// that the assembly happened to file under the same heading).
export const isParticipationNotice = (title) => /public\s+(hearing|participation|sitting)|memorand|bunge\s+mashinani|e-?participation|views\s+of\s+the\s+public|stakeholders?/i.test(title ?? '');

// Venue only when the source states it in so many words ("Venue: ..."); never inferred from a ward or a town name.
export function venueIn(text) {
  const m = String(text ?? '').match(/venue\s*[:\-–]\s*([^.;\n]{3,120})/i);
  return m ? m[1].trim() : null;
}

// --- cadence: how often each assembly uploads each kind of document -----------------------------------
export function cadence(documents) {
  const groups = new Map();
  for (const d of documents) {
    if (!d.uploaded) continue;
    const k = `${d.county}|${d.type}`;
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(d.uploaded);
  }
  return [...groups.entries()].map(([k, dates]) => {
    const [county, type] = k.split('|');
    const sorted = [...new Set(dates)].sort();
    const gaps = sorted.slice(1).map((d, i) => (Date.parse(d) - Date.parse(sorted[i])) / 86400000);
    const median = gaps.length ? [...gaps].sort((a, b) => a - b)[Math.floor(gaps.length / 2)] : null;
    return { county, type, uploads: dates.length, upload_days: sorted.length, first: sorted[0], last: sorted.at(-1), median_gap_days: median };
  }).sort((a, b) => a.county.localeCompare(b.county) || a.type.localeCompare(b.type));
}
