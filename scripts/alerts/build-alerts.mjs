// Alert generator. Reads the assembly watcher's record (src/data/living/assembly.json), the county budget timetable and,
// if given, a Neon-exported assembly records file, and writes src/data/alerts.json: DRAFT alerts only.
// Nothing is public until an editor approves it through a reviewed import file (scripts/alerts/import-alerts.mjs).
//
//   node scripts/alerts/build-alerts.mjs                       # write src/data/alerts.json
//   node scripts/alerts/build-alerts.mjs --dry-run             # print counts, write nothing
//   node scripts/alerts/build-alerts.mjs --today 2026-12-06 --since-days 30 --records neon-assembly.json --out some.json
//
// Rules: every sentence comes from a recorded fact (a title, a date the title states, an upload date); every alert cites
// its source; the wording is neutral; Kisii is always listed first and treated like Nyamira; no names of people are
// written (an MCA or officer name is never taken from a title). A regenerated draft replaces the old draft, but an
// alert an editor has approved or rejected is kept exactly as it is, so a reviewed text never changes underneath a reader.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { dateInTitle, isParticipationNotice, venueIn } from '../../src/lib/assembly.js';
import budgetSteps from '../../src/data/budget-steps.js';
import {
  COUNTY_ORDER, COUNTY_NAME, VERIFICATION, addDays, daysBetween, longDate, shortDay, mondayOf, idFor, contentHash, validateAlerts, sortAlerts,
} from '../../src/lib/assembly-alerts.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
export const ASSEMBLY_FILE = path.join(root, 'src', 'data', 'living', 'assembly.json');
export const OUT_FILE = path.join(root, 'src', 'data', 'alerts.json');

const SITTING_TYPES = new Set(['order-paper', 'hansard', 'votes-proceedings']);
const TYPE_NOUN = { 'order-paper': ['order paper', 'order papers'], hansard: ['Hansard report', 'Hansard reports'], 'votes-proceedings': ['votes and proceedings record', 'votes and proceedings records'] };
const SITE_OF = {
  kisii: { name: 'County Assembly of Kisii website', url: 'https://kisiiassembly.go.ke' },
  nyamira: { name: 'County Assembly of Nyamira website', url: 'https://nyamiraassembly.go.ke' },
};
// Kenyan day-first dates written with dots in a title: "Order Paper 10.7.2025 Morning", "3.6.25". Day first, as the assemblies write them.
export function sittingDate(title) {
  const m = String(title ?? '').match(/(?<![\d.])(\d{1,2})\.(\d{1,2})\.(\d{4}|\d{2})(?![\d.]*\d)/);
  if (m) {
    const y = m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3]);
    const out = `${y}-${String(m[2]).padStart(2, '0')}-${String(m[1]).padStart(2, '0')}`;
    const t = new Date(`${out}T00:00:00Z`);
    if (!Number.isNaN(t.getTime()) && t.getUTCMonth() + 1 === Number(m[2]) && t.getUTCDate() === Number(m[1])) return out;
  }
  return dateInTitle(title);
}
const plural = (n, [one, many]) => `${n} ${n === 1 ? one : many}`;
const list = (xs) => (xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}`);
const srcOf = (d) => ({ title: d.title, url: d.url, ...(d.page ? { page: d.page } : {}) });
const PROCUREMENT = /tender|vacanc|career|supply chain|prequalif|insurance|group life|recruit/i;

function base(fields, today) {
  const a = { ...fields, verification_status: VERIFICATION, status: 'draft', approved_by: 'none', drafted_by: 'generator', created: today };
  a.content_hash = contentHash(a);
  return a;
}

// ---- public participation notices ----
export function participationAlerts(documents, today, sinceDays) {
  const from = addDays(today, -sinceDays);
  return documents
    .filter((d) => d.type === 'public-participation' && !PROCUREMENT.test(d.title))
    .filter((d) => (d.date ?? d.uploaded ?? d.first_seen.slice(0, 10)) >= from)
    .map((d) => {
      const eventDate = d.date ?? dateInTitle(d.title);
      const venue = d.venue ?? null;
      const name = SITE_OF[d.county].name.replace(' website', '');
      const posted = d.uploaded ?? d.first_seen.slice(0, 10);
      const s = [`The ${name} posted a notice titled "${d.title}" under Public participation on its website on ${longDate(posted)}.`];
      s.push(eventDate ? `The notice gives the date ${longDate(eventDate)}.` : 'The listing does not give a date, so open the notice to see if it names one.');
      s.push(venue ? `The venue named is ${venue}.` : 'The listing does not name a venue.');
      s.push('Public participation is when members of the public give their views to the assembly.');
      return base({
        id: `al-pn-${d.county}-${idFor(d.id)}`, kind: 'participation-notice', county: d.county, title: `Public participation notice, ${COUNTY_NAME[d.county]}`,
        summary: s.join(' '), date: eventDate ?? posted, event_date: eventDate ?? null, when: eventDate ? `${longDate(eventDate)} (as the notice states)` : null, where: venue,
        source_document: srcOf(d),
      }, today);
    });
}

// ---- sitting breakdowns: one per county and sitting date, from the documents posted ----
export function sittingAlerts(documents, today, sinceDays, records = null) {
  const from = addDays(today, -sinceDays);
  const groups = new Map();
  for (const d of documents.filter((x) => SITTING_TYPES.has(x.type))) {
    const date = d.date ?? sittingDate(d.title);
    if (!date || date > today || date < from) continue;
    const k = `${d.county}|${date}`;
    if (!groups.has(k)) groups.set(k, { county: d.county, date, docs: [] });
    groups.get(k).docs.push(d);
  }
  const fromRecords = new Map((records?.sittings ?? []).filter((r) => COUNTY_ORDER.includes(r.county) && r.date && r.date >= from && r.date <= today).map((r) => [`${r.county}|${r.date}`, r]));
  for (const k of fromRecords.keys()) if (!groups.has(k)) { const r = fromRecords.get(k); groups.set(k, { county: r.county, date: r.date, docs: [] }); }
  return [...groups.values()].map((g) => {
    const docs = g.docs.sort((a, b) => a.id.localeCompare(b.id));
    const counts = Object.entries(Object.groupBy(docs, (d) => d.type)).map(([t, xs]) => plural(xs.length, TYPE_NOUN[t]));
    const rec = fromRecords.get(`${g.county}|${g.date}`);
    const name = SITE_OF[g.county].name.replace(' website', '');
    const s = [];
    if (docs.length) s.push(`The ${name} website lists ${plural(docs.length, ['document', 'documents'])} for the sitting of ${longDate(g.date)}: ${list(counts)}.`);
    if (rec?.agenda?.length) s.push(`The recorded business for the sitting: ${rec.agenda.slice(0, 5).join('; ')}.`);
    const defs = [docs.some((d) => d.type === 'order-paper') && 'an order paper lists the business planned for the day', docs.some((d) => d.type === 'hansard') && 'Hansard is the written record of what was said'].filter(Boolean);
    if (defs.length) s.push(`${defs.join(', and ').replace(/^./, (c) => c.toUpperCase())}.`);
    s.push('We have not summarised the documents; open them to read the full text.');
    const source = docs[0] ? srcOf(docs[0]) : rec.source;
    return base({
      id: `al-sb-${g.county}-${g.date}`, kind: 'sitting-breakdown', county: g.county, title: `Sitting of ${longDate(g.date)}, ${COUNTY_NAME[g.county]}`,
      summary: s.slice(0, 4).join(' '), date: g.date, event_date: g.date, source_document: source,
      ...(docs.length > 1 ? { sources: docs.map(srcOf) } : {}),
    }, today);
  });
}

// ---- weekly roundup: each county separately, Kisii first, never compared ----
export function weeklyRoundup(documents, today) {
  // The most recent full week (Monday to Sunday) that has ended by today.
  const thisMonday = mondayOf(today);
  const sunday = addDays(today, 0) === addDays(thisMonday, 6) ? today : addDays(thisMonday, -1);
  const monday = addDays(sunday, -6);
  const sections = COUNTY_ORDER.map((county) => {
    const docs = documents.filter((d) => d.county === county && SITTING_TYPES.has(d.type)).map((d) => ({ d, date: d.date ?? sittingDate(d.title) })).filter((x) => x.date && x.date >= monday && x.date <= sunday);
    const days = [...new Set(docs.map((x) => x.date))].sort();
    const text = days.length
      ? `${plural(days.length, ['sitting', 'sittings'])} recorded, on ${list(days.map(shortDay))}. ${plural(docs.length, ['document', 'documents'])} posted.`
      : 'No sitting recorded.';
    return { county, text, docs: docs.map((x) => x.d) };
  });
  const sources = sections.flatMap((s) => s.docs.slice(0, 10).map(srcOf));
  const summary = [`Week of ${shortDay(monday)} to ${longDate(sunday)}.`, ...sections.map((s) => `${COUNTY_NAME[s.county]}: ${s.text.replace(/\.\s+\d+ documents? posted\.$/, '.').replace(/ \d+ documents? posted\.$/, '')}`),
    'Counts come from the documents each assembly posted on its own website.'].join(' ');
  return base({
    id: `al-wr-${monday}`, kind: 'weekly-roundup', county: 'both', title: `Assembly roundup, week of ${shortDay(monday)} to ${longDate(sunday)}`,
    summary, date: sunday, sections: sections.map((s) => ({ county: s.county, text: s.text })),
    source_document: sources[0] ?? { title: `${SITE_OF.kisii.name} (and ${SITE_OF.nyamira.name})`, url: SITE_OF.kisii.url },
    sources: [...sources, ...COUNTY_ORDER.map((c) => ({ title: SITE_OF[c].name, url: SITE_OF[c].url }))],
  }, today);
}

// ---- deadlines (Public Finance Management Act timetable, the same for both counties) ----
export const PFM_SOURCE = { title: 'Public Finance Management Act, 2012 (county budget timetable)', url: 'https://new.kenyalaw.org/' };
export function nextOccurrence(m, d, today) {
  const y = Number(today.slice(0, 4));
  const pad = (n) => String(n).padStart(2, '0');
  const this_year = `${y}-${pad(m)}-${pad(d)}`;
  return this_year >= today ? this_year : `${y + 1}-${pad(m)}-${pad(d)}`;
}
export function deadlineAlerts(today, windowDays = 45, steps = budgetSteps) {
  const out = [];
  for (const county of COUNTY_ORDER) {
    for (const step of steps) {
      const date = nextOccurrence(step.m, step.d, today);
      const left = daysBetween(today, date);
      if (left > windowDays) continue;
      out.push(base({
        id: `al-dl-${county}-${idFor(step.what, date)}`, kind: 'deadline', county, title: `${step.what}: deadline ${longDate(date)}, ${COUNTY_NAME[county]}`,
        summary: `The ${step.what} is due ${step.when.replace(/^By /, 'by ')} (${longDate(date)}). That is ${left} ${left === 1 ? 'day' : 'days'} after this alert was written on ${longDate(today)}. The Public Finance Management Act, 2012 sets this date for every county.`,
        date, event_date: date, days_from_created: left, source_document: PFM_SOURCE,
      }, today));
    }
  }
  return out;
}

// ---- assemble ----
export function buildAlerts({ assembly, existing = [], today, sinceDays = 30, records = null }) {
  const docs = assembly.documents ?? [];
  const fresh = [...participationAlerts(docs, today, sinceDays), ...sittingAlerts(docs, today, sinceDays, records), weeklyRoundup(docs, today), ...deadlineAlerts(today)];
  const old = new Map(existing.map((a) => [a.id, a]));
  const merged = new Map(existing.filter((a) => a.status !== 'draft').map((a) => [a.id, a])); // reviewed alerts stay as they are
  for (const a of fresh) {
    const prev = old.get(a.id);
    if (prev && prev.status !== 'draft') continue;
    merged.set(a.id, prev ? { ...a, created: prev.created } : a);
    if (prev) merged.get(a.id).content_hash = contentHash(merged.get(a.id));
  }
  return sortAlerts([...merged.values()]);
}

export function countsByCounty(alerts) {
  const c = {};
  for (const a of alerts) { const k = `${a.county}/${a.kind}`; c[k] = (c[k] ?? 0) + 1; }
  return c;
}

function arg(name, args) { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : null; }
export function main(args = process.argv.slice(2)) {
  const today = arg('--today', args) ?? new Date().toISOString().slice(0, 10);
  const sinceDays = Number(arg('--since-days', args) ?? 30);
  const out = arg('--out', args) ?? OUT_FILE;
  const assembly = JSON.parse(fs.readFileSync(arg('--assembly', args) ?? ASSEMBLY_FILE, 'utf8'));
  const recordsPath = arg('--records', args);
  const records = recordsPath ? JSON.parse(fs.readFileSync(recordsPath, 'utf8')) : null;
  const existing = fs.existsSync(out) ? (JSON.parse(fs.readFileSync(out, 'utf8')).alerts ?? []) : [];
  const alerts = buildAlerts({ assembly, existing, today, sinceDays, records });
  const errors = validateAlerts(alerts);
  if (errors.length) throw new Error('alerts would be invalid:\n' + errors.slice(0, 10).join('\n'));
  const file = { schema: 1, note: 'Written by scripts/alerts/build-alerts.mjs. Drafts until an editor approves them with scripts/alerts/import-alerts.mjs. Only approved alerts are public. No personal data.', generated: today, alerts };
  console.log(`${alerts.length} alerts (${alerts.filter((a) => a.status === 'draft').length} draft, ${alerts.filter((a) => a.status === 'approved').length} approved).`);
  for (const [k, n] of Object.entries(countsByCounty(alerts)).sort()) console.log(`  ${k}: ${n}`);
  if (args.includes('--dry-run')) return alerts;
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, `${JSON.stringify(file, null, 2)}\n`);
  console.log(`Wrote ${path.relative(root, out)}`);
  return alerts;
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
