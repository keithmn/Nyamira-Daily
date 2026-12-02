// The living-data sync (decision #115): reviewed KoboToolbox submissions and Google Sheet rows become the files in
// src/data/living/. Only reviewed rows count (Kobo "Approved", or initials in the sheet's reviewed_by column), and
// only the fields named below are copied: names, phone numbers, notes and photos never leave Kobo.
//
//   node scripts/living/sync.mjs                  # from Kobo and the published sheet (see fieldwork/README.md)
//   node scripts/living/sync.mjs --from-dir DIR   # from exported files: place-visit.json, road-check.json,
//                                                 # market-prices.json, events.csv, videos.csv (any may be missing)
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { validateEvents, placeById, statusLabel, conditionLabel, kisiiPlaceId } from '../../src/lib/places.js';
import { validatePrices } from '../../src/lib/prices.js';
import { validatePhotos } from '../../src/lib/place-photo-rules.js';
import { reviewerCode } from '../lib/reviewer-code.mjs';
import { parseCsv } from '../fieldwork/build-forms.mjs';
import register from '../../src/data/ward-register.json' with { type: 'json' };

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const living = path.join(root, 'src', 'data', 'living');
const APPROVED = 'validation_status_approved';
const evidenceFor = (method) => (method === 'visit' ? 'verified' : 'unverified');
const dateOf = (s) => (s.today || s._submission_time || '').slice(0, 10);

// The reviewer is a pseudonymous code, never the Kobo username (decision #159): see scripts/lib/reviewer-code.mjs.
const reviewerOf = (s) => reviewerCode(s._validation_status?.by_whom);
const approved = (list) => list.filter((s) => s?._validation_status?.uid === APPROVED && s.privacy_ok);
const words = (v) => String(v ?? '').split(' ').filter(Boolean);

// --- the land chain (decision #140): county -> constituency -> ward, checked against the IEBC ward register --------
// A record's county, constituency and ward must agree with the register. An older record with only a ward gets its
// county and constituency from the register (the register is the source, so this is not a guess) and is marked
// chain_derived. A record that disagrees with the register is refused with a clear message.
const slugOf = (s) => String(s ?? '').toLowerCase().split(/[^a-z0-9]+/).filter(Boolean).join('-');
const wardBySlug = new Map(register.wards.map((w) => [w.slug, w]));
const constituencyKey = (v) => { // accepts the slug, the name or the IEBC code
  const s = slugOf(v); return register.constituencies.find((c) => slugOf(c.name) === s || c.code === String(v).trim())?.name ?? null;
};
export { reviewerCode };
export function resolveChain(s, label) {
  const at = `${label}: `;
  const ward = wardBySlug.get(slugOf(s.ward));
  if (!s.ward) throw new Error(at + 'ward is missing; every record needs its ward');
  if (!ward) throw new Error(at + `ward "${s.ward}" is not in the ward register`);
  if (s.county && slugOf(s.county) !== ward.county) throw new Error(at + `ward ${ward.name} is in ${register.counties[ward.county].name} County, not "${s.county}"`);
  if (s.constituency) {
    const c = constituencyKey(s.constituency);
    if (!c) throw new Error(at + `constituency "${s.constituency}" is not in the register`);
    if (c !== ward.constituency) throw new Error(at + `ward ${ward.name} is in ${ward.constituency} constituency, not "${s.constituency}"`);
  }
  const derived = !s.county || !s.constituency;
  return { county: ward.county, constituency: slugOf(ward.constituency), ward: ward.slug, ...(derived ? { chain_derived: true } : {}) };
}

// --- Kobo forms -> events ---------------------------------------------------------------------------
const clean = (v) => String(v ?? '').trim().replace(/\s+/g, ' ');
// The fields of a visit to a place that is not in the registry yet, in the same shape the events and photo records use
// (same validation), kept on the new-place record.
function heldVisit(s) {
  const held = {};
  if (s.status) { if (!statusLabel[s.status]) throw new Error(`place visit ${s._id}: unknown status ${s.status}`); held.status = s.status; }
  if (s.condition) { if (!conditionLabel[s.condition]) throw new Error(`place visit ${s._id}: unknown condition ${s.condition}`); held.condition = s.condition; }
  const services = words(s.services).filter((x) => x !== 'none');
  const water = ['water_available', 'power_available'].filter((q) => s[q] === 'yes' || s[q] === 'no').map((q) => [q === 'water_available' ? 'running-water' : 'electricity', s[q]]);
  if (services.length || water.length) held.services = [...services.map((x) => [x, 'yes']), ...water].map(([name, value]) => ({ name, value }));
  const profile = {};
  if (clean(s.opening_hours)) profile['opening-hours'] = clean(s.opening_hours);
  if (clean(s.institution_contact) && s.contact_is_institution) profile.contact = clean(s.institution_contact);
  const access = words(s.accessibility).filter((x) => x !== 'none' || words(s.accessibility).length === 1);
  if (access.length) profile.accessibility = access.join(' ');
  if (Object.keys(profile).length) held.profile = profile;
  const photos = heldPhotos(s);
  if (photos.length) held.photos = photos;
  return held;
}
export function fromPlaceVisits(subs) {
  const events = []; const newPlaces = [];
  for (const s of approved(subs)) {
    const chain = resolveChain(s, `place visit ${s._id}`);
    const base = { ...chain, observed_on: dateOf(s), method: s.method, source: `kobo:place-visit:${s._id}`, via: 'kobo-place-visit', evidence: evidenceFor(s.method), reviewed_by: reviewerOf(s), ...(s.video_id ? { video: s.video_id } : {}) };
    if (s.place === 'new') {
      // A place not on the list is held with everything the visit recorded, until an editor adds it to the registry (docs/LIVING_DATA or fieldwork/KOBO_SETUP.md).
      newPlaces.push({ name: s.new_place_name, type: s.new_place_type, ...chain, location: s.location ?? null, observed_on: base.observed_on, source: base.source, via: 'kobo-place-visit', method: s.method, evidence: base.evidence, reviewed_by: base.reviewed_by, held: heldVisit(s) });
      continue;
    }
    const place = String(s.place).toLowerCase();
    if (s.status) events.push({ place, field: 'status', value: s.status, ...base });
    if (s.condition) events.push({ place, field: 'condition', value: s.condition, ...base });
    for (const svc of words(s.services).filter((x) => x !== 'none')) events.push({ place, field: `service:${svc}`, value: 'yes', ...base });
    // Profile fields (decision #153). The contact counts only when the reporter confirmed it is the institution's own.
    const text = (v) => String(v ?? '').trim().replace(/\s+/g, ' ');
    if (text(s.opening_hours)) events.push({ place, field: 'profile:opening-hours', value: text(s.opening_hours), ...base });
    if (text(s.institution_contact) && s.contact_is_institution) events.push({ place, field: 'profile:contact', value: text(s.institution_contact), ...base });
    const access = words(s.accessibility).filter((x) => x !== 'none' || words(s.accessibility).length === 1);
    if (access.length) events.push({ place, field: 'profile:accessibility', value: access.join(' '), ...base });
    for (const [q, svc] of [['water_available', 'running-water'], ['power_available', 'electricity']]) {
      if (s[q] === 'yes' || s[q] === 'no') events.push({ place, field: `service:${svc}`, value: s[q], ...base });
    }
  }
  return { events, newPlaces };
}
// Photo references go to the review queue as `pending`, never approved (docs/PLACE_PHOTOS.md). A photo is referenced
// only when the reporter ticked both confirmations. The reporter is a pseudonymous code, never a username.
const reporterCode = (s) => 'rep-' + crypto.createHash('sha256').update(String(s._submitted_by || s._submission_time || s._id)).digest('hex').slice(0, 8);
// The photo references of one submission, as pending review records (without the place). A photo is referenced only when
// both confirmations are ticked; the file name must be a plain name.
function photoRefs(s) {
  if (!s.photo_no_people || !s.photo_consent_ok) return [];
  const out = [];
  for (const q of ['photo_outside', 'photo_inside']) {
    const file = String(s[q] ?? '').trim();
    if (!file || /[\\/]/.test(file) || file.includes('..')) continue;
    out.push({ file, caption: String(s.photo_caption ?? '').trim(), alt: String(s.photo_alt ?? '').trim(),
      credit: s.method === 'visit' ? 'Gusii Daily field team' : 'A resident, shared with permission', taken_on: dateOf(s), reporter_id: reporterCode(s),
      consent_ok: true, no_identifiable_people_confirmed: true, reviewed_by: '', reviewed_on: '', status: 'pending', source: `kobo:place-visit:${s._id}` });
  }
  return out;
}
const heldPhotos = (s) => photoRefs(s);
export function photosFromPlaceVisits(subs) {
  const out = [];
  for (const s of approved(subs)) {
    if (!s.place || s.place === 'new') continue;
    for (const ref of photoRefs(s)) out.push({ place_id: String(s.place).toLowerCase(), ...ref });
  }
  return out;
}
// A submission that is no longer approved in Kobo (un-approved, put on hold or deleted) loses its events and prices on
// the next sync. Its photo record is handled here, and a reviewer's decision is never overwritten:
//   pending  -> rejected (with a note, and `rejected_by_sync` so a later re-approval can put it back in the queue);
//   rejected -> left as it is, unless the sync itself rejected it and the submission is approved again (back to pending);
//   approved -> left as it is, with a warning: someone must decide to take it down (docs/PLACE_PHOTOS.md, Takedown).
const KOBO_SRC = /^kobo:place-visit:/;
export function reconcilePhotos(existing, approvedSubs) {
  const live = new Set(approvedSubs.map((s) => `kobo:place-visit:${s._id}`));
  const rejected = []; const restored = []; const warnings = [];
  const photos = existing.map((p) => {
    if (!KOBO_SRC.test(p.source ?? '')) return p;
    const id = `${p.place_id}/${p.file}`;
    if (live.has(p.source)) {
      if (p.status === 'rejected' && p.rejected_by_sync) { const { rejected_by_sync, note, ...rest } = p; restored.push(id); return { ...rest, status: 'pending' }; }
      return p;
    }
    if (p.status === 'pending') { rejected.push(id); return { ...p, status: 'rejected', rejected_by_sync: true, note: 'Its Kobo submission is no longer approved (un-approved, on hold or deleted); rejected by the sync.' }; }
    if (p.status === 'approved') warnings.push(`photo ${id} is APPROVED but its Kobo submission (${p.source}) is no longer approved. It was left as it is; decide whether to take it down (docs/PLACE_PHOTOS.md, Takedown).`);
    return p;
  });
  return { photos, rejected, restored, warnings };
}
// Existing records are never changed (a reviewer's decision stands); only photos not yet listed are added, as pending.
export function mergePhotos(existing, incoming) {
  const key = (p) => `${p.place_id}/${p.file}`; const have = new Set(existing.map(key));
  return [...existing, ...incoming.filter((p) => !have.has(key(p)))];
}
export function fromRoadChecks(subs) {
  const events = []; const newPlaces = [];
  for (const s of approved(subs)) {
    const chain = resolveChain(s, `road check ${s._id}`);
    const base = { ...chain, observed_on: dateOf(s), method: s.method, source: `kobo:road-check:${s._id}`, via: 'kobo-road-check', evidence: evidenceFor(s.method), reviewed_by: reviewerOf(s), ...(s.video_id ? { video: s.video_id } : {}) };
    if (s.road === 'new') {
      const held = {};
      if (s.condition) { if (!conditionLabel[s.condition]) throw new Error(`road check ${s._id}: unknown condition ${s.condition}`); held.condition = s.condition; }
      if (words(s.passable_by).length) held.passable_by = words(s.passable_by);
      if (s.drainage && s.drainage !== 'unknown') held.drainage = s.drainage;
      if (s.works_seen === 'yes') held.status = 'under-construction';
      newPlaces.push({ name: s.new_road_name, type: 'Road', ...chain, location: s.location ?? null, observed_on: base.observed_on, source: base.source, via: 'kobo-road-check', method: s.method, evidence: base.evidence, reviewed_by: base.reviewed_by, held });
      continue;
    }
    const place = String(s.road).toLowerCase();
    if (s.condition) events.push({ place, field: 'condition', value: s.condition, ...base });
    for (const mode of words(s.passable_by)) events.push({ place, field: `service:passable-by-${mode}`, value: 'yes', ...base });
    if (s.drainage && s.drainage !== 'unknown') events.push({ place, field: 'service:drains', value: s.drainage, ...base });
    if (s.works_seen === 'yes') events.push({ place, field: 'status', value: 'under-construction', ...base });
  }
  return { events, newPlaces };
}
export function fromMarketPrices(subs) {
  const prices = [];
  for (const s of approved(subs)) {
    const chain = resolveChain(s, `market prices ${s._id}`);
    const market = s.market === 'new' ? { name: s.new_market_name } : { place: String(s.market).toLowerCase() };
    for (const p of s.price ?? []) {
      const g = (k) => p[`price/${k}`] ?? p[k];
      prices.push({ ...market, ...chain, item: g('item'), unit: g('unit'), quantity: Number(g('quantity')), price_ksh: Number(g('price_ksh')), seller: g('seller') ?? 'unknown',
        observed_on: dateOf(s), method: s.method, evidence: evidenceFor(s.method), source: `kobo:market-prices:${s._id}`, reviewed_by: reviewerOf(s) });
    }
  }
  return prices;
}

// --- the sheet ----------------------------------------------------------------------------------
const table = (csv) => { const [head, ...rows] = parseCsv(csv); return rows.map((r) => Object.fromEntries(head.map((h, i) => [h.trim(), (r[i] ?? '').trim()]))); };
export function fromSheetEvents(csv) {
  return table(csv).filter((r) => r.reviewed_by && r.place_id).map((r) => ({
    place: r.place_id.toLowerCase(), field: r.field, value: r.value, observed_on: r.observed_on, method: r.method,
    source: r.source, via: 'sheet', evidence: r.evidence, reviewed_by: r.reviewed_by, ...(r.video_id ? { video: r.video_id } : {}),
  }));
}
export function fromSheetVideos(csv) {
  return table(csv).filter((r) => r.reviewed_by && r.video_id).map((r) => {
    if (!/^[A-Za-z0-9_-]{11}$/.test(r.youtube_id)) throw new Error(`video ${r.video_id}: youtube_id must be 11 characters`);
    const places = words(r.places).map((p) => p.toLowerCase());
    for (const p of places) if (!placeById.has(p)) throw new Error(`video ${r.video_id}: unknown place ${p}`);
    // links: "/counties/nyamira/money/2025-26/ Budget 2025/26; /counties/places/nym-f0006/ Chepngombe Health Centre" (a site address, a space, its label)
    const links = (r.links ?? '').split(';').map((x) => x.trim()).filter(Boolean).map((x) => { const sp = x.indexOf(' '); const href = sp < 0 ? x : x.slice(0, sp); return { href, label: sp < 0 ? x : x.slice(sp + 1).trim() }; });
    for (const l of links) if (!/^\/[a-z0-9/_#?=&.-]*$/i.test(l.href)) throw new Error(`video ${r.video_id}: link must be a site address starting with /: ${l.href}`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(r.published_on)) throw new Error(`video ${r.video_id}: published_on must be YYYY-MM-DD`);
    return { id: r.video_id, title: r.title, youtube_id: r.youtube_id, published_on: r.published_on, places, links, summary: r.summary };
  });
}

// --- the site's own report forms (decision #49) -> events ------------------------------------------
const slug = (s) => s.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean).join('-');
export function fromSiteReports(facilityObs, roadReports) {
  // Kisii facility ids (KSI-H0001) have kis- place ids (src/lib/places.js kisiiPlaceId).
  const fac = facilityObs.map((o) => ({ place: kisiiPlaceId(o.facilityId), field: `service:${slug(o.capability)}`, value: { 'reported-available': 'yes', 'reported-unavailable': 'no' }[o.status] ?? 'unknown',
    observed_on: o.observedOn, method: 'resident-report', source: `site-report:${o.id}`, via: 'site-report', evidence: o.evidence, reviewed_by: 'site-review' }));
  const road = roadReports.map((r) => ({ place: r.roadId.toLowerCase(), field: 'condition', value: r.grade, observed_on: r.observedOn,
    method: 'resident-report', source: `site-report:${r.id}`, via: 'site-report', evidence: r.evidence, reviewed_by: 'site-review' }));
  return [...fac, ...road];
}

// --- merge: each channel read this run replaces its own events in full (so an event un-approved in Kobo, or
// deleted from the sheet, disappears); events from channels not read this run are kept as they are.
export function merge(existing, incoming, channelsRead) {
  const kept = existing.filter((e) => !channelsRead.includes(e.via));
  return [...kept, ...incoming].sort((a, b) => a.observed_on.localeCompare(b.observed_on) || a.place.localeCompare(b.place) || a.field.localeCompare(b.field) || a.source.localeCompare(b.source));
}

// New places (not on the list) are replaced per channel too, so reading only the place visits never drops the roads.
export function mergeNewPlaces(existing, incoming, channelsRead) {
  return [...existing.filter((p) => !channelsRead.includes(p.via)), ...incoming].sort((a, b) => a.observed_on.localeCompare(b.observed_on) || a.source.localeCompare(b.source));
}

// --- fetching ------------------------------------------------------------------------------------
async function kobo(uid) {
  const server = process.env.KOBO_SERVER || 'https://kf.kobotoolbox.org';
  if (!uid || !process.env.KOBO_TOKEN) return null;
  const out = []; let url = `${server}/api/v2/assets/${uid}/data/?format=json&limit=1000`;
  while (url) {
    const res = await fetch(url, { headers: { Authorization: `Token ${process.env.KOBO_TOKEN}` } });
    if (!res.ok) throw new Error(`Kobo ${uid}: HTTP ${res.status}`);
    const page = await res.json(); out.push(...page.results); url = page.next;
  }
  return out;
}
async function sheet(url) { if (!url) return null; const res = await fetch(url); if (!res.ok) throw new Error(`sheet: HTTP ${res.status}`); return res.text(); }
function local(dir, name) {
  const f = path.join(dir, name); if (!fs.existsSync(f)) return null;
  const s = fs.readFileSync(f, 'utf8'); if (!name.endsWith('.json')) return s;
  const j = JSON.parse(s); return Array.isArray(j) ? j : j.results;
}
const readJson = (f, fallback) => (fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : fallback);
const writeJson = (f, v) => { const s = JSON.stringify(v, null, 2) + '\n'; if (!fs.existsSync(f) || fs.readFileSync(f, 'utf8') !== s) { fs.writeFileSync(f, s); return true; } return false; };

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const i = process.argv.indexOf('--from-dir'); const dir = i > 0 ? path.resolve(process.argv[i + 1]) : null;
  const get = dir
    ? { visit: local(dir, 'place-visit.json'), road: local(dir, 'road-check.json'), market: local(dir, 'market-prices.json'), events: local(dir, 'events.csv'), videos: local(dir, 'videos.csv') }
    : { visit: await kobo(process.env.KOBO_PLACE_VISIT), road: await kobo(process.env.KOBO_ROAD_CHECK), market: await kobo(process.env.KOBO_MARKET_PRICES), events: await sheet(process.env.SHEET_EVENTS_CSV), videos: await sheet(process.env.SHEET_VIDEOS_CSV) };
  const pv = get.visit ? fromPlaceVisits(get.visit) : null;
  const rc = get.road ? fromRoadChecks(get.road) : null;
  const incoming = [...(pv?.events ?? []), ...(rc?.events ?? []), ...(get.events ? fromSheetEvents(get.events) : []),
    ...fromSiteReports(readJson(path.join(root, 'src/data/facility-observations.json'), []), readJson(path.join(root, 'src/data/road-conditions.json'), []))];
  const channels = ['site-report', ...(pv ? ['kobo-place-visit'] : []), ...(rc ? ['kobo-road-check'] : []), ...(get.events ? ['sheet'] : [])];
  const events = merge(readJson(path.join(living, 'events.json'), []), incoming, channels);
  validateEvents(events);
  const changed = [];
  if (writeJson(path.join(living, 'events.json'), events)) changed.push(`events.json (${events.length})`);
  // Every price needs a market, item, unit, quantity, date, source, evidence label and a ward chain that agrees with the register.
  if (get.market && writeJson(path.join(living, 'prices.json'), validatePrices(fromMarketPrices(get.market)))) changed.push('prices.json');
  if (get.videos && writeJson(path.join(living, 'videos.json'), fromSheetVideos(get.videos))) changed.push('videos.json');
  const newPlaces = mergeNewPlaces(readJson(path.join(living, 'new-places.json'), []), [...(pv?.newPlaces ?? []), ...(rc?.newPlaces ?? [])], [...(pv ? ['kobo-place-visit'] : []), ...(rc ? ['kobo-road-check'] : [])]);
  if ((pv || rc) && writeJson(path.join(living, 'new-places.json'), newPlaces)) changed.push(`new-places.json (${newPlaces.length} held, to add to the registry by hand)`);
  if (pv) {
    const r = reconcilePhotos(readJson(path.join(living, 'photos.json'), []), approved(get.visit));
    const photos = mergePhotos(r.photos, photosFromPlaceVisits(get.visit));
    validatePhotos(photos, { processed: false });
    if (writeJson(path.join(living, 'photos.json'), photos)) changed.push(`photos.json (${photos.filter((p) => p.status === 'pending').length} pending review)`);
    for (const id of r.rejected) console.log(`Photo ${id}: its submission is no longer approved in Kobo, marked rejected.`);
    for (const id of r.restored) console.log(`Photo ${id}: its submission is approved again, back in the review queue.`);
    for (const w of r.warnings) console.log(`WARNING: ${w}`);
  }
  const missing = Object.entries(get).filter(([, v]) => v == null).map(([k]) => k);
  console.log(changed.length ? `Updated: ${changed.join(', ')}` : 'No changes.');
  if (missing.length) console.log(`Not read (no file or no settings): ${missing.join(', ')}`);
}
