// Turn place-visit submissions into dated events on each place (decision #140). A visit never overwrites a facility
// record: it is appended to data-src/living/visits/<place-id>.json, and goes to the review queue for a decision.
// Kept: the date, the visit's status, condition, services, staff count, water, power, opening hours, accessibility and
// the GPS point. Dropped: names, contact details, notes, photos and anything else.
//   node scripts/fieldwork/visit-sync.mjs --from-dir DIR     from exported JSON (one file per export)
//   node scripts/fieldwork/visit-sync.mjs                    from the Kobo API (KOBO_PLACE_VISIT in .env.local)
import { readFileSync, writeFileSync, existsSync, readdirSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const root = fileURLToPath(new URL('../..', import.meta.url));
const OUT = root + 'data-src/living/visits/';
const QUEUE = root + 'data-src/review/items.json';
const KEEP = ['status', 'condition', 'services', 'staff_present', 'water_available', 'power_available', 'opening_hours', 'accessibility', 'location'];

export function toEvent(row) {
  const place = String(row.place ?? '').trim();
  if (!place || place === 'not_on_list') return null;
  const event = { id: String(row._id ?? row._uuid ?? ''), place, visited_on: (row._submission_time ?? '').slice(0, 10) || null };
  for (const k of KEEP) if (row[k] !== undefined && row[k] !== '') event[k] = row[k];
  return event;
}

export function appendEvents(events, dir = OUT) {
  mkdirSync(dir, { recursive: true });
  const added = [];
  const byPlace = {};
  for (const e of events) (byPlace[e.place] ??= []).push(e);
  for (const [place, list] of Object.entries(byPlace)) {
    const file = join(dir, `${place}.json`);
    const doc = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : { place, note: 'Dated visits. Each visit is an event; nothing here overwrites the facility record.', events: [] };
    const seen = new Set(doc.events.map((x) => x.id));
    for (const e of list) if (!seen.has(e.id)) { doc.events.push(e); added.push(e); }
    writeFileSync(file, JSON.stringify(doc, null, 1) + '\n');
  }
  return added;
}

export function queueVisits(events, file = QUEUE) {
  const doc = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : { note: 'Review decisions.', items: [] };
  let n = 0;
  for (const e of events) {
    const id = `place-visit:${e.id}`;
    if (doc.items.some((i) => i.id === id)) continue;
    doc.items.push({ id, kind: 'place-visit', ref: e.id, summary: `${e.place} visited ${e.visited_on ?? ''}`, status: 'open', added: e.visited_on });
    n++;
  }
  writeFileSync(file, JSON.stringify(doc, null, 1) + '\n');
  return n;
}

async function fromKobo() {
  const env = Object.fromEntries(readFileSync(root + '.env.local', 'utf8').split('\n').filter((l) => /^[A-Z_]+=/.test(l)).map((l) => { const i = l.indexOf('='); return [l.slice(0, i), l.slice(i + 1).trim()]; }));
  const server = env.KOBO_SERVER.replace(/\/$/, '');
  const rows = [];
  let url = `${server}/api/v2/assets/${env.KOBO_PLACE_VISIT}/data/?format=json&limit=300`;
  while (url) {
    const res = await fetch(url, { headers: { Authorization: `Token ${env.KOBO_TOKEN}` } });
    if (!res.ok) throw new Error(`Kobo: HTTP ${res.status}`);
    const j = await res.json(); rows.push(...j.results); url = j.next;
  }
  return rows;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const i = process.argv.indexOf('--from-dir');
  const rows = i >= 0
    ? readdirSync(process.argv[i + 1]).filter((f) => f.endsWith('.json')).flatMap((f) => JSON.parse(readFileSync(`${process.argv[i + 1]}/${f}`, 'utf8')))
    : await fromKobo();
  const events = rows.map(toEvent).filter(Boolean);
  const added = appendEvents(events);
  const queued = queueVisits(added);
  console.log(`${rows.length} submissions, ${events.length} usable visits, ${added.length} new events, ${queued} queued for review`);
}
